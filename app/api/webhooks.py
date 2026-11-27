from fastapi import APIRouter, Request, Header, HTTPException, Depends
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any

from app.models.database import get_db
from app.models.entities import User, MessageModel, TaskModel
from app.connectors import get_connector
from app.pipeline.filter import should_process_message
from app.pipeline.context import build_extraction_context
from app.ai.extractor import AIExtractor
from app.decision.engine import DecisionEngine
from app.calendar.google import GoogleCalendarProvider
from app.reminders.ladder import schedule_reminders_for_task
from app.core.logging import logger

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])

extractor = AIExtractor()
decision_engine = DecisionEngine()
gcal_provider = GoogleCalendarProvider()

@router.post("/{connector_type}")
async def handle_connector_webhook(
    connector_type: str,
    request: Request,
    db: Session = Depends(get_db)
):
    """Inbound webhook entry point for all connectors (PDF Section 15 & 4.1)."""
    headers = dict(request.headers)
    try:
        payload = await request.json()
    except Exception:
        payload = {}

    connector = get_connector(connector_type)
    events = connector.handle_webhook(payload, headers)

    user = db.query(User).filter_by(id="default-user").first()
    if not user:
        raise HTTPException(status_code=404, detail="Default user not found")

    processed_results = []

    for raw_event in events:
        # 1. Normalize
        unified_msg = connector.to_unified(raw_event, user_id=user.id)

        # Record message record
        msg_record = MessageModel(
            id=unified_msg.id,
            connector_id=unified_msg.connector_id,
            channel_id=unified_msg.channel.id,
            channel_name=unified_msg.channel.name,
            sender=unified_msg.sender.name,
            text_hash=unified_msg.raw_hash,
            raw_ref=unified_msg.text,
            status="pending"
        )
        db.add(msg_record)
        db.commit()

        # 2. Pre-filter
        pass_filter, filter_reason = should_process_message(unified_msg)
        if not pass_filter:
            msg_record.status = "filtered_out"
            db.commit()
            processed_results.append({
                "message_id": unified_msg.id,
                "status": "filtered_out",
                "reason": filter_reason
            })
            continue

        # 3. Context builder
        context_data = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)

        # 4. AI extraction
        extracted_items = extractor.extract_deadlines(db, unified_msg, context_data)

        # 5. Deterministic Decision Engine
        for item in extracted_items:
            decision = decision_engine.process_item(db, item, unified_msg, user)
            
            # If auto_add or update_existing, sync calendar and schedule reminders automatically
            if decision.action in ("auto_add", "update_existing") and decision.target_task_id:
                task = db.query(TaskModel).filter_by(id=decision.target_task_id).first()
                if task:
                    if not task.calendar_event_id:
                        event_id = gcal_provider.create_event(task)
                        task.calendar_provider = "google"
                        task.calendar_event_id = event_id
                    else:
                        gcal_provider.update_event(task.calendar_event_id, task)
                    db.commit()
                    schedule_reminders_for_task(db, task, user)

            elif decision.action == "cancel_existing" and decision.target_task_id:
                task = db.query(TaskModel).filter_by(id=decision.target_task_id).first()
                if task and task.calendar_event_id:
                    gcal_provider.delete_event(task.calendar_event_id)
                db.commit()

            processed_results.append({
                "message_id": unified_msg.id,
                "title": item.title,
                "decision": decision.action,
                "reason": decision.reason,
                "due_at": item.due_datetime
            })

        msg_record.status = "processed"
        db.commit()

    return {"status": "ok", "processed": processed_results}
