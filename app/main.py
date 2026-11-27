import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import logger
from app.core.security import decrypt_token
from app.models.database import init_db, SessionLocal
from app.api.routes import router as api_router
from app.api.webhooks import router as webhooks_router
from app.reminders.scheduler import ReminderScheduler
from app.pipeline.queue import enqueue_message, process_queued_jobs

scheduler = ReminderScheduler()


async def background_reminder_worker():
    """Background task polling for due reminders every 60 seconds (PDF Section 12.1)."""
    while True:
        try:
            db = SessionLocal()
            try:
                scheduler.poll_and_dispatch_due_reminders(db)
            finally:
                db.close()
        except Exception as e:
            logger.error(f"Error in background reminder worker: {e}")
        await asyncio.sleep(60)


async def background_queue_worker():
    """Background worker draining durable job queue with retries & DLQ (PDF Section 7)."""
    while True:
        try:
            db = SessionLocal()
            try:
                process_queued_jobs(db, batch_size=10)
            finally:
                db.close()
        except Exception as e:
            logger.error(f"Error in background queue worker: {e}")
        await asyncio.sleep(2)


async def background_telegram_polling_worker():
    """Poll Telegram updates if a Telegram bot token is configured (PDF Section 5.1 & 14.2)."""
    offset = None
    from app.connectors.telegram import TelegramConnector
    from app.connectors.telegram_commands import handle_telegram_update
    from app.models.entities import User, ConnectorModel

    tc = TelegramConnector()

    while True:
        try:
            db = SessionLocal()
            try:
                user = db.query(User).filter_by(id="default-user").first()
                conn = db.query(ConnectorModel).filter_by(user_id=user.id, type="telegram", status="active").first() if user else None
                token = decrypt_token(conn.encrypted_tokens) if (conn and conn.encrypted_tokens) else settings.TELEGRAM_BOT_TOKEN
                if token and user:
                    updates, next_offset = tc.poll(token, offset)
                    offset = next_offset
                    for upd in updates:
                        if handle_telegram_update(db, upd, user, token):
                            continue
                        unified_msg = tc.to_unified(upd, user_id=user.id)
                        enqueue_message(db, unified_msg)
            finally:
                db.close()
        except Exception as e:
            logger.debug(f"Telegram polling check: {e}")
        await asyncio.sleep(4)


async def background_gmail_polling_worker():
    """Poll Gmail IMAP unread messages if configured (PDF Section 5.2)."""
    from app.connectors.gmail_poller import poll_gmail_unread
    from app.pipeline.normalize import normalize_raw_event
    from app.models.entities import User

    while True:
        try:
            if settings.GMAIL_IMAP_USER and settings.GMAIL_IMAP_APP_PASSWORD:
                emails = poll_gmail_unread()
                if emails:
                    db = SessionLocal()
                    try:
                        user = db.query(User).filter_by(id="default-user").first()
                        if user:
                            for em in emails:
                                unified_msg = normalize_raw_event("gmail", em, user_id=user.id, connector_id="gmail-imap")
                                enqueue_message(db, unified_msg)
                    finally:
                        db.close()
        except Exception as e:
            logger.debug(f"Gmail polling check: {e}")
        await asyncio.sleep(30)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing Universal Deadline Agent database...")
    init_db()

    reminder_task = asyncio.create_task(background_reminder_worker())
    queue_task = asyncio.create_task(background_queue_worker())
    telegram_task = asyncio.create_task(background_telegram_polling_worker())
    gmail_task = asyncio.create_task(background_gmail_polling_worker())
    logger.info("Universal Deadline Agent started successfully (all autonomous workers active).")

    yield

    reminder_task.cancel()
    queue_task.cancel()
    telegram_task.cancel()
    gmail_task.cancel()


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.VERSION,
    description="AI Agent that reads messages/files, extracts deadlines, syncs calendar, and manages escalating reminders.",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(webhooks_router)


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }


static_dir = Path(__file__).resolve().parent.parent / "static"
if static_dir.exists():
    app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

    @app.get("/")
    def serve_dashboard():
        index_file = static_dir / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        return {"message": "Universal Deadline Agent API running."}
