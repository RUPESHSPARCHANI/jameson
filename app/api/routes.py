import json
import uuid
from datetime import datetime, timedelta
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response, UploadFile, File
from sqlalchemy.orm import Session

from app.models.database import get_db
from app.models.entities import (
    User, ConnectorModel, ChannelModel, TaskModel, TaskHistory,
    ReminderModel, PendingConfirmation, AuditLog, MessageModel, JobQueue
)
from app.models.schemas import (
    TaskResponse, TaskCreate, TaskUpdate, ConfirmationCardResponse,
    ConnectorCreate, ConnectorResponse, UserSettingsResponse, SettingsUpdate,
    UnifiedMessage, ChannelInfo, SenderInfo, ExtractedItem
)
from app.pipeline.filter import should_process_message
from app.pipeline.context import build_extraction_context
from app.ai.extractor import AIExtractor
from app.decision.engine import DecisionEngine
from app.calendar.ics import ICSCalendarProvider
from app.calendar.google import GoogleCalendarProvider
from app.reminders.ladder import schedule_reminders_for_task
from app.core.security import encrypt_token

router = APIRouter(prefix="/v1", tags=["V1 API"])

extractor = AIExtractor()
decision_engine = DecisionEngine()
ics_provider = ICSCalendarProvider()
gcal_provider = GoogleCalendarProvider()

# ----------------- Dashboard Stats -----------------

@router.get("/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Summary metrics for the dashboard header."""
    user = db.query(User).filter_by(id="default-user").first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    open_tasks_count = db.query(TaskModel).filter(TaskModel.user_id == user.id, TaskModel.status == "open").count()
    done_tasks_count = db.query(TaskModel).filter(TaskModel.user_id == user.id, TaskModel.status == "done").count()
    pending_conf_count = db.query(PendingConfirmation).filter(PendingConfirmation.user_id == user.id, PendingConfirmation.status == "pending").count()
    connectors_count = db.query(ConnectorModel).filter(ConnectorModel.user_id == user.id).count()
    total_messages = db.query(MessageModel).count()

    now = datetime.utcnow()
    upcoming_3days = (
        db.query(TaskModel)
        .filter(TaskModel.user_id == user.id, TaskModel.status == "open", TaskModel.due_at >= now, TaskModel.due_at <= now + timedelta(days=3))
        .count()
    )

    return {
        "open_tasks": open_tasks_count,
        "done_tasks": done_tasks_count,
        "pending_confirmations": pending_conf_count,
        "active_connectors": connectors_count,
        "total_messages_processed": total_messages,
        "upcoming_3days": upcoming_3days,
        "user_mode": user.mode,
        "timezone": user.timezone
    }

# ----------------- Connectors (Section 15) -----------------

@router.get("/connectors")
def list_connectors(db: Session = Depends(get_db)):
    """List Telegram Bot connector and its genuine connection status (PDF Section 5.4 & 15)."""
    from app.connectors.telegram import TelegramConnector
    from app.core.security import decrypt_token
    from app.core.config import settings

    user = db.query(User).filter_by(id="default-user").first()
    model = db.query(ConnectorModel).filter_by(user_id=user.id, type="telegram").first()
    token = decrypt_token(model.encrypted_tokens) if (model and model.encrypted_tokens) else settings.TELEGRAM_BOT_TOKEN

    is_configured = bool(token)
    bot_username = None
    can_read_groups = False
    if token:
        res = TelegramConnector().test_connection(token)
        if res.get("ok"):
            bot_username = res.get("bot_username")
            can_read_groups = res.get("can_read_all_group_messages", False)

    return [{
        "type": "telegram",
        "name": "Telegram Bot API",
        "desc": "Official Bot API. Reads group & DM messages, extracts deadlines, syncs your calendar, and sends escalating reminders with Done/Snooze buttons.",
        "icon": "send",
        "official": True,
        "auth_type": "bot_token",
        "id": model.id if model else None,
        "status": "active" if is_configured else "not_configured",
        "is_configured": is_configured,
        "bot_username": bot_username,
        "can_read_all_group_messages": can_read_groups,
        "chat_linked": bool(user.telegram_chat_id or settings.TELEGRAM_CHAT_ID),
        "last_health_at": model.last_health_at.isoformat() if (model and model.last_health_at) else None
    }]

@router.post("/connectors/telegram/test-message")
def send_telegram_test_ping(db: Session = Depends(get_db)):
    """Send a real test message to the user's linked Telegram chat."""
    from app.core.security import decrypt_token
    from app.core.config import settings
    from app.reminders.notifiers import TelegramNotifier

    user = db.query(User).filter_by(id="default-user").first()
    model = db.query(ConnectorModel).filter_by(user_id=user.id, type="telegram").first()
    token = decrypt_token(model.encrypted_tokens) if (model and model.encrypted_tokens) else settings.TELEGRAM_BOT_TOKEN
    chat_id = user.telegram_chat_id or settings.TELEGRAM_CHAT_ID

    if not token:
        raise HTTPException(status_code=400, detail="Telegram Bot Token is not configured yet.")
    if not chat_id:
        raise HTTPException(status_code=400, detail="No Telegram chat linked yet. Open your bot in Telegram and send /start first!")

    ok = TelegramNotifier().send_text(
        "✅ *Universal Deadline Agent is LIVE!*\n\nSend or forward any deadline message here (or add me to a group) and I will note it down and add it to your calendar automatically.",
        chat_id=chat_id,
        bot_token=token
    )
    if not ok:
        raise HTTPException(status_code=502, detail="Failed to send message via Telegram Bot API.")
    return {"status": "sent", "chat_id": chat_id}

@router.post("/connectors/{connector_type}/configure")
def configure_connector(connector_type: str, payload: Dict[str, Any], db: Session = Depends(get_db)):
    """Authenticate and save genuine API credentials for a source connector (PDF Section 5.4)."""
    user = db.query(User).filter_by(id="default-user").first()
    token = payload.get("token", "").strip()
    
    extra_info = {}
    if connector_type == "telegram" and token:
        from app.connectors.telegram import TelegramConnector
        tc = TelegramConnector()
        test_res = tc.test_connection(token)
        if not test_res.get("ok"):
            raise HTTPException(status_code=400, detail=f"Telegram validation failed: {test_res.get('error')}")
        extra_info["bot_username"] = test_res.get("bot_username")
        extra_info["bot_name"] = test_res.get("bot_name")

    conn = db.query(ConnectorModel).filter_by(user_id=user.id, type=connector_type).first()
    if not conn:
        conn = ConnectorModel(
            id=str(uuid.uuid4()),
            user_id=user.id,
            type=connector_type,
            name=payload.get("name") or f"{connector_type.capitalize()} Connector",
            status="active",
            encrypted_tokens=encrypt_token(token),
            scopes=payload.get("scopes", "read,webhook")
        )
        db.add(conn)
    else:
        conn.encrypted_tokens = encrypt_token(token)
        conn.status = "active"
        conn.last_health_at = datetime.utcnow()
    
    db.commit()
    return {"status": "connected", "type": connector_type, **extra_info}

@router.post("/connectors")
def create_connector(payload: ConnectorCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    conn = ConnectorModel(
        id=str(uuid.uuid4()),
        user_id=user.id,
        type=payload.type,
        name=payload.name or f"{payload.type.capitalize()} Connector",
        status="active",
        encrypted_tokens=encrypt_token(payload.tokens or ""),
        scopes=payload.scopes or "read,webhook"
    )
    db.add(conn)
    db.commit()
    db.refresh(conn)
    return conn

@router.delete("/connectors/{conn_id}")
def delete_connector(conn_id: str, db: Session = Depends(get_db)):
    conn = db.query(ConnectorModel).filter(ConnectorModel.id == conn_id).first()
    if not conn:
        raise HTTPException(status_code=404, detail="Connector not found")
    db.delete(conn)
    db.commit()
    return {"status": "deleted", "id": conn_id}

@router.get("/connectors/{conn_id}/channels")
def list_connector_channels(conn_id: str, db: Session = Depends(get_db)):
    channels = db.query(ChannelModel).filter(ChannelModel.connector_id == conn_id).all()
    return channels

# ----------------- Tasks (Section 15) -----------------

@router.get("/tasks")
def list_tasks(
    status: Optional[str] = None,
    from_date: Optional[str] = Query(None, alias="from"),
    type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    user = db.query(User).filter_by(id="default-user").first()
    query = db.query(TaskModel).filter(TaskModel.user_id == user.id)

    if status:
        query = query.filter(TaskModel.status == status)
    if type:
        query = query.filter(TaskModel.type == type)
    if from_date:
        try:
            dt = datetime.fromisoformat(from_date)
            query = query.filter(TaskModel.due_at >= dt)
        except Exception:
            pass

    tasks = query.order_by(TaskModel.due_at.asc()).all()
    
    results = []
    for t in tasks:
        results.append({
            "id": t.id,
            "title": t.title,
            "description": t.description,
            "type": t.type,
            "due_at": t.due_at.isoformat() if t.due_at else None,
            "start_at": t.start_at.isoformat() if t.start_at else None,
            "all_day": t.all_day,
            "timezone": t.timezone,
            "status": t.status,
            "priority": t.priority,
            "confidence": t.confidence,
            "assigned_to": t.assigned_to,
            "calendar_provider": t.calendar_provider,
            "calendar_event_id": t.calendar_event_id,
            "source_channel": t.source_channel,
            "source_quote": t.source_quote,
            "permalink": t.permalink,
            "version": t.version,
            "created_at": t.created_at.isoformat() if t.created_at else None,
            "reminders_count": len(t.reminders)
        })
    return results

@router.post("/tasks")
def create_manual_task(payload: TaskCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    task = TaskModel(
        id=str(uuid.uuid4()),
        user_id=user.id,
        title=payload.title,
        description=payload.description or "",
        type=payload.type,
        due_at=payload.due_at.replace(tzinfo=None) if payload.due_at else None,
        start_at=payload.start_at.replace(tzinfo=None) if payload.start_at else None,
        all_day=payload.all_day,
        timezone=payload.timezone or user.timezone,
        priority=payload.priority,
        status="open",
        confidence=1.0,
        assigned_to="me",
        source_channel="Manual",
        source_quote=payload.source_quote or "Created manually"
    )
    db.add(task)
    db.commit()

    # Schedule reminders
    schedule_reminders_for_task(db, task, user)

    return {"status": "created", "task_id": task.id, "title": task.title}

@router.patch("/tasks/{task_id}")
def update_task(task_id: str, payload: TaskUpdate, db: Session = Depends(get_db)):
    task = db.query(TaskModel).filter(TaskModel.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    old_status = task.status
    if payload.title is not None:
        task.title = payload.title
    if payload.description is not None:
        task.description = payload.description
    if payload.status is not None:
        task.status = payload.status
    if payload.priority is not None:
        task.priority = payload.priority
    if payload.due_at is not None:
        task.due_at = payload.due_at.replace(tzinfo=None)

    # Handle Snooze
    if payload.snooze_hours and payload.snooze_hours > 0:
        if task.due_at:
            task.due_at += timedelta(hours=payload.snooze_hours)
        task.status = "open"

    task.version += 1
    task.updated_at = datetime.utcnow()

    history = TaskHistory(
        task_id=task.id,
        change="updated" if old_status == task.status else f"status_{task.status}",
        old_value=old_status,
        new_value=task.status,
        by="user"
    )
    db.add(history)
    db.commit()

    return {"status": "updated", "task_id": task.id, "new_status": task.status}

@router.delete("/tasks/{task_id}")
def delete_task(task_id: str, db: Session = Depends(get_db)):
    task = db.query(TaskModel).filter(TaskModel.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    db.delete(task)
    db.commit()
    return {"status": "deleted", "task_id": task_id}

# ----------------- Confirmations / Inbox Review (Section 14 & 15) -----------------

@router.get("/confirmations")
def list_pending_confirmations(db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    confs = (
        db.query(PendingConfirmation)
        .filter(PendingConfirmation.user_id == user.id, PendingConfirmation.status == "pending")
        .order_by(PendingConfirmation.created_at.desc())
        .all()
    )
    results = []
    for c in confs:
        try:
            draft_data = json.loads(c.task_draft_json)
        except Exception:
            draft_data = {}
        results.append({
            "id": c.id,
            "status": c.status,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "expires_at": c.expires_at.isoformat() if c.expires_at else None,
            "draft": draft_data
        })
    return results

@router.post("/confirmations/{conf_id}/accept")
def accept_confirmation(conf_id: str, db: Session = Depends(get_db)):
    conf = db.query(PendingConfirmation).filter(PendingConfirmation.id == conf_id).first()
    if not conf or conf.status != "pending":
        raise HTTPException(status_code=404, detail="Confirmation not found or already handled")

    draft_data = json.loads(conf.task_draft_json)
    user = db.query(User).filter_by(id=conf.user_id).first()

    due_dt = None
    if draft_data.get("due_datetime"):
        try:
            due_dt = datetime.fromisoformat(draft_data["due_datetime"]).replace(tzinfo=None)
        except Exception:
            pass

    task = TaskModel(
        id=str(uuid.uuid4()),
        user_id=user.id,
        title=draft_data.get("title", "Confirmed Deadline"),
        description=draft_data.get("description", ""),
        type=draft_data.get("type", "deadline"),
        due_at=due_dt,
        all_day=draft_data.get("all_day", False),
        timezone=draft_data.get("timezone", user.timezone),
        status="open",
        priority="high" if draft_data.get("type") == "exam" else "medium",
        confidence=1.0,
        assigned_to="me",
        source_quote=draft_data.get("source_quote", ""),
        source_channel="Confirmed Review",
        version=1
    )
    db.add(task)
    conf.status = "accepted"

    # Add to calendar
    event_id = gcal_provider.create_event(task)
    task.calendar_provider = "google"
    task.calendar_event_id = event_id

    db.commit()

    # Schedule reminders
    schedule_reminders_for_task(db, task, user)

    return {"status": "accepted", "task_id": task.id, "title": task.title}

@router.post("/confirmations/{conf_id}/reject")
def reject_confirmation(conf_id: str, db: Session = Depends(get_db)):
    conf = db.query(PendingConfirmation).filter(PendingConfirmation.id == conf_id).first()
    if not conf:
        raise HTTPException(status_code=404, detail="Confirmation not found")
    conf.status = "rejected"
    db.commit()
    return {"status": "rejected", "id": conf_id}

# ----------------- Universal Ingest / Share Endpoint (Section 5.3 & 15) -----------------

@router.post("/ingest")
async def universal_ingest(payload: Dict[str, Any], db: Session = Depends(get_db)):
    """Universal share-to-app / forwarding ingestion endpoint (PDF Section 15 & 5.3)."""
    user = db.query(User).filter_by(id="default-user").first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Build UnifiedMessage
    from app.pipeline.normalize import normalize_raw_event
    unified_msg = normalize_raw_event(
        source="ingest",
        raw_payload=payload,
        user_id=user.id,
        connector_id="ingest-universal"
    )

    # Save minimal message record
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

    # Pre-filter
    pass_filter, filter_reason = should_process_message(unified_msg)
    if not pass_filter:
        msg_record.status = "filtered_out"
        db.commit()
        return {
            "status": "filtered_out",
            "reason": filter_reason,
            "message_id": unified_msg.id
        }

    # Context builder
    context_data = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)

    # AI Extraction
    items = extractor.extract_deadlines(db, unified_msg, context_data)

    decisions = []
    for item in items:
        decision = decision_engine.process_item(db, item, unified_msg, user)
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

        decisions.append({
            "action": decision.action,
            "reason": decision.reason,
            "item": item.model_dump(),
            "target_task_id": decision.target_task_id,
            "conflict_detected": decision.conflict_detected,
            "conflict_details": decision.conflict_details
        })

    msg_record.status = "processed"
    db.commit()

    return {
        "status": "processed",
        "message_id": unified_msg.id,
        "items_found": len(items),
        "decisions": decisions
    }

@router.post("/ingest/file")
async def ingest_file_upload(file: UploadFile = File(...), db: Session = Depends(get_db)):
    """Upload PDF, ICS, TXT, or CSV file for direct deadline extraction (PDF Section 8.1)."""
    from app.pipeline.files import extract_text_from_file
    from app.models.schemas import AttachmentSchema
    from app.pipeline.normalize import normalize_raw_event

    user = db.query(User).filter_by(id="default-user").first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 10MB limit")

    extracted_text, direct_ics = extract_text_from_file(file.filename or "upload.txt", content)

    # If ICS file parsed directly, bypass LLM (PDF Section 8.1)
    if direct_ics:
        item = ExtractedItem(**direct_ics)
        unified_msg = normalize_raw_event("ingest", {"text": extracted_text, "channel_name": f"File: {file.filename}"}, user_id=user.id)
        dec = decision_engine.process_item(db, item, unified_msg, user)
        if dec.action == "auto_add" and dec.target_task_id:
            t = db.query(TaskModel).filter_by(id=dec.target_task_id).first()
            if t:
                t.calendar_event_id = gcal_provider.create_event(t)
                t.calendar_provider = "google"
                db.commit()
                schedule_reminders_for_task(db, t, user)
        return {"status": "processed_ics_direct", "filename": file.filename, "decision": dec.action, "title": item.title}

    # Otherwise pass extracted text through standard AI extraction pipeline
    unified_msg = normalize_raw_event(
        source="ingest",
        raw_payload={
            "text": extracted_text[:4000],
            "channel_name": f"File: {file.filename}",
            "attachments": [{"type": "file", "name": file.filename or "upload", "extracted_text": extracted_text[:4000]}]
        },
        user_id=user.id
    )
    context_data = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)
    items = extractor.extract_deadlines(db, unified_msg, context_data)
    decisions = []
    for item in items:
        dec = decision_engine.process_item(db, item, unified_msg, user)
        if dec.action in ("auto_add", "update_existing") and dec.target_task_id:
            t = db.query(TaskModel).filter_by(id=dec.target_task_id).first()
            if t:
                t.calendar_event_id = gcal_provider.create_event(t)
                t.calendar_provider = "google"
                db.commit()
                schedule_reminders_for_task(db, t, user)
        decisions.append({"action": dec.action, "title": item.title, "due_at": item.due_datetime})

    return {"status": "processed_file", "filename": file.filename, "items_found": len(items), "decisions": decisions}

@router.get("/queue/status")
def get_queue_status(db: Session = Depends(get_db)):
    """Inspect durable queue & dead-letter queue metrics (PDF Section 7 & 18.3)."""
    return {
        "pending": db.query(JobQueue).filter_by(status="pending").count(),
        "processing": db.query(JobQueue).filter_by(status="processing").count(),
        "completed": db.query(JobQueue).filter_by(status="completed").count(),
        "dead_letter": db.query(JobQueue).filter_by(status="dead_letter").count()
    }

# ----------------- Pipeline Simulator (Interactive Inspection) -----------------

@router.post("/pipeline/simulate")
def simulate_pipeline(payload: Dict[str, Any], db: Session = Depends(get_db)):
    """
    Real-time simulator: step through Normalizer -> Filter -> Context -> AI Extractor -> Decision Engine.
    Allows testing any raw message and inspecting decisions live.
    """
    user = db.query(User).filter_by(id="default-user").first()
    source = payload.get("source", "telegram")
    text = payload.get("text", "")
    sender = payload.get("sender", "Classmate")
    channel = payload.get("channel", "Study Group")

    # 1. Normalize
    from app.pipeline.normalize import normalize_raw_event
    unified_msg = normalize_raw_event(
        source=source,
        raw_payload={
            "text": text,
            "sender": sender,
            "chat_name": channel,
            "channel_name": channel
        },
        user_id=user.id,
        connector_id=f"{source}-sim"
    )

    # 2. Filter
    pass_filter, filter_reason = should_process_message(unified_msg)

    # 3. Context
    context_data = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)

    # 4. Extraction
    items = []
    if pass_filter:
        items = extractor.extract_deadlines(db, unified_msg, context_data)

    # 5. Decisions
    decisions = []
    for item in items:
        dec = decision_engine.process_item(db, item, unified_msg, user)
        decisions.append({
            "action": dec.action,
            "reason": dec.reason,
            "item": item.model_dump(),
            "conflict": dec.conflict_detected,
            "conflict_details": dec.conflict_details
        })

    return {
        "unified_message": unified_msg.model_dump(),
        "filter": {"passed": pass_filter, "reason": filter_reason},
        "context_summary": {
            "now": context_data["now_iso"],
            "weekday": context_data["weekday"],
            "open_tasks_count": len(context_data["open_tasks"])
        },
        "extracted_items": [i.model_dump() for i in items],
        "decisions": decisions
    }

# ----------------- Calendar ICS Subscription Feed (Section 11) -----------------

@router.get("/calendar/feed.ics")
def export_ics_calendar(db: Session = Depends(get_db)):
    """Live iCalendar feed for Google Calendar, Apple Calendar, and Outlook."""
    user = db.query(User).filter_by(id="default-user").first()
    tasks = db.query(TaskModel).filter(TaskModel.user_id == user.id, TaskModel.status == "open").all()
    ics_content = ics_provider.generate_calendar_feed(tasks)
    return Response(content=ics_content, media_type="text/calendar")

@router.get("/calendar/status")
def get_calendar_status():
    """Check whether real Google Calendar OAuth2 is configured and working."""
    if not gcal_provider.is_configured():
        return {"provider": "local_ics", "google_connected": False, "detail": "Using local .ics feed (Google OAuth not configured yet)"}
    res = gcal_provider.test_connection()
    return {"provider": "google" if res.get("ok") else "local_ics", "google_connected": bool(res.get("ok")), **res}

@router.post("/calendar/google/configure")
def configure_google_calendar(payload: Dict[str, Any]):
    """Save and verify Google Calendar OAuth2 credentials."""
    from app.core.config import settings
    client_id = payload.get("client_id", "").strip()
    client_secret = payload.get("client_secret", "").strip()
    refresh_token = payload.get("refresh_token", "").strip()
    if not (client_id and client_secret and refresh_token):
        raise HTTPException(status_code=400, detail="client_id, client_secret, and refresh_token are all required.")

    test_provider = GoogleCalendarProvider(client_id=client_id, client_secret=client_secret, refresh_token=refresh_token)
    res = test_provider.test_connection()
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=f"Google Calendar verification failed: {res.get('error')}")

    settings.GOOGLE_CLIENT_ID = client_id
    settings.GOOGLE_CLIENT_SECRET = client_secret
    settings.GOOGLE_REFRESH_TOKEN = refresh_token
    gcal_provider.client_id = client_id
    gcal_provider.client_secret = client_secret
    gcal_provider.refresh_token = refresh_token
    return {"status": "connected", **res}

# ----------------- Settings (Section 15) -----------------

@router.get("/settings")
def get_settings(db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    return {
        "id": user.id,
        "email": user.email,
        "timezone": user.timezone,
        "locale": user.locale,
        "mode": user.mode,
        "quiet_hours_start": user.quiet_hours_start,
        "quiet_hours_end": user.quiet_hours_end
    }

@router.put("/settings")
def update_settings(payload: SettingsUpdate, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    if payload.timezone is not None:
        user.timezone = payload.timezone
    if payload.locale is not None:
        user.locale = payload.locale
    if payload.mode is not None:
        user.mode = payload.mode
    if payload.quiet_hours_start is not None:
        user.quiet_hours_start = payload.quiet_hours_start
    if payload.quiet_hours_end is not None:
        user.quiet_hours_end = payload.quiet_hours_end

    db.commit()
    return {"status": "updated", "mode": user.mode, "timezone": user.timezone}

# ----------------- Audit Logs & Privacy Deletion (Section 15 & 17.2) -----------------

@router.get("/audit-logs")
def get_audit_logs(limit: int = 50, db: Session = Depends(get_db)):
    user = db.query(User).filter_by(id="default-user").first()
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.user_id == user.id)
        .order_by(AuditLog.ts.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": l.id,
            "event": l.event,
            "details": json.loads(l.details_json) if l.details_json else {},
            "timestamp": l.ts.isoformat() if l.ts else None
        }
        for l in logs
    ]

@router.delete("/me/data")
def delete_all_user_data(db: Session = Depends(get_db)):
    """Full data erasure endpoint (PDF Section 15 & 17.2 Privacy by Design)."""
    user = db.query(User).filter_by(id="default-user").first()
    if user:
        db.query(TaskModel).filter(TaskModel.user_id == user.id).delete()
        db.query(PendingConfirmation).filter(PendingConfirmation.user_id == user.id).delete()
        db.query(ConnectorModel).filter(ConnectorModel.user_id == user.id).delete()
        db.query(AuditLog).filter(AuditLog.user_id == user.id).delete()
        db.query(MessageModel).delete()
        db.commit()
    return {"status": "all_user_data_erased"}
