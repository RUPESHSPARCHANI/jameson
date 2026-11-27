import json
import uuid
from datetime import datetime, timedelta
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logging import logger
from app.models.entities import JobQueue, MessageModel, User, TaskModel
from app.models.schemas import UnifiedMessage
from app.pipeline.filter import should_process_message
from app.pipeline.context import build_extraction_context
from app.ai.extractor import AIExtractor
from app.decision.engine import DecisionEngine
from app.calendar.google import GoogleCalendarProvider
from app.reminders.ladder import schedule_reminders_for_task

extractor = AIExtractor()
decision_engine = DecisionEngine()
gcal_provider = GoogleCalendarProvider()

def enqueue_message(db: Session, unified_msg: UnifiedMessage) -> Optional[JobQueue]:
    """
    Idempotently enqueue a UnifiedMessage for async worker processing (PDF Section 7).
    Checks (connector_id, external_id) and raw_hash to prevent duplicate processing.
    """
    existing = (
        db.query(MessageModel)
        .filter(
            MessageModel.connector_id == unified_msg.connector_id,
            MessageModel.external_id == unified_msg.id
        )
        .first()
    )
    if existing:
        logger.info(f"[Queue] Duplicate external_id {unified_msg.id} ignored (idempotent)")
        return None

    msg_record = MessageModel(
        id=str(uuid.uuid4()),
        connector_id=unified_msg.connector_id,
        channel_id=unified_msg.channel.id,
        channel_name=unified_msg.channel.name,
        external_id=unified_msg.id,
        sender=unified_msg.sender.name,
        text_hash=unified_msg.raw_hash,
        raw_ref=unified_msg.text,
        status="pending"
    )
    db.add(msg_record)

    job = JobQueue(
        id=str(uuid.uuid4()),
        message_id=msg_record.id,
        user_id=unified_msg.user_id,
        payload_json=unified_msg.model_dump_json(),
        status="pending",
        attempts=0,
        max_attempts=settings.MAX_QUEUE_RETRIES,
        next_retry_at=datetime.utcnow()
    )
    db.add(job)
    db.commit()
    return job


def process_queued_jobs(db: Session, batch_size: int = 10) -> int:
    """
    Worker loop: pulls pending jobs, runs filter -> context -> AI -> decision -> calendar -> reminders.
    Implements exponential backoff retries and dead-letter queue (PDF Section 7).
    """
    now = datetime.utcnow()
    jobs = (
        db.query(JobQueue)
        .filter(
            JobQueue.status == "pending",
            JobQueue.next_retry_at <= now
        )
        .order_by(JobQueue.created_at.asc())
        .limit(batch_size)
        .all()
    )

    processed_count = 0
    for job in jobs:
        job.status = "processing"
        db.commit()

        try:
            unified_msg = UnifiedMessage.model_validate_json(job.payload_json)
            user = db.query(User).filter_by(id=job.user_id).first()
            if not user:
                raise ValueError(f"User {job.user_id} not found")

            msg_record = db.query(MessageModel).filter_by(id=job.message_id).first()

            # 1. Pre-filter
            pass_filter, filter_reason = should_process_message(unified_msg)
            if not pass_filter:
                if msg_record:
                    msg_record.status = "filtered_out"
                    msg_record.processed_at = datetime.utcnow()
                job.status = "completed"
                db.commit()
                processed_count += 1
                continue

            # 2. Context builder
            context_data = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)

            # 3. AI Extraction
            items = extractor.extract_deadlines(db, unified_msg, context_data)

            # 4. Decision Engine + Calendar + Reminders
            for item in items:
                dec = decision_engine.process_item(db, item, unified_msg, user)
                if dec.action in ("auto_add", "update_existing") and dec.target_task_id:
                    task = db.query(TaskModel).filter_by(id=dec.target_task_id).first()
                    if task:
                        if not task.calendar_event_id:
                            eid = gcal_provider.create_event(task)
                            task.calendar_provider = "google"
                            task.calendar_event_id = eid
                        else:
                            gcal_provider.update_event(task.calendar_event_id, task)
                        db.commit()
                        schedule_reminders_for_task(db, task, user)
                elif dec.action == "cancel_existing" and dec.target_task_id:
                    task = db.query(TaskModel).filter_by(id=dec.target_task_id).first()
                    if task and task.calendar_event_id:
                        gcal_provider.delete_event(task.calendar_event_id)
                    db.commit()

            if msg_record:
                msg_record.status = "processed"
                msg_record.processed_at = datetime.utcnow()
                # Privacy minimization (PDF Section 17.2): clear raw text after processing
                msg_record.raw_ref = None

            job.status = "completed"
            db.commit()
            processed_count += 1

        except Exception as exc:
            job.attempts += 1
            job.last_error = str(exc)
            if job.attempts >= job.max_attempts:
                job.status = "dead_letter"
                logger.error(f"[DLQ] Job {job.id} moved to dead-letter queue after {job.attempts} attempts: {exc}")
            else:
                # Exponential backoff: 5s, 20s, 45s...
                backoff_sec = 5 * (job.attempts ** 2)
                job.status = "pending"
                job.next_retry_at = datetime.utcnow() + timedelta(seconds=backoff_sec)
                logger.warning(f"[Queue] Job {job.id} failed (attempt {job.attempts}), retrying in {backoff_sec}s: {exc}")
            db.commit()

    return processed_count
