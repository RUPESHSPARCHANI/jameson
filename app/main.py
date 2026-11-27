import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.logging import logger
from app.models.database import init_db, SessionLocal
from app.api.routes import router as api_router
from app.api.webhooks import router as webhooks_router
from app.reminders.scheduler import ReminderScheduler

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

async def background_telegram_polling_worker():
    """Poll Telegram updates if a Telegram bot token is configured (PDF Section 5.1 & 5.3)."""
    offset = None
    from app.connectors.telegram import TelegramConnector
    from app.core.security import decrypt_token
    from app.pipeline.filter import should_process_message
    from app.pipeline.context import build_extraction_context
    from app.ai.extractor import AIExtractor
    from app.decision.engine import DecisionEngine
    from app.calendar.google import GoogleCalendarProvider
    from app.reminders.ladder import schedule_reminders_for_task
    from app.models.entities import User, ConnectorModel, TaskModel

    tc = TelegramConnector()
    extractor = AIExtractor()
    decision_engine = DecisionEngine()
    gcal = GoogleCalendarProvider()

    while True:
        try:
            db = SessionLocal()
            try:
                user = db.query(User).filter_by(id="default-user").first()
                conn = db.query(ConnectorModel).filter_by(user_id=user.id, type="telegram", status="active").first() if user else None
                if conn and conn.encrypted_tokens:
                    token = decrypt_token(conn.encrypted_tokens)
                    if token:
                        updates, next_offset = tc.poll(token, offset)
                        offset = next_offset
                        for upd in updates:
                            unified_msg = tc.to_unified(upd, user_id=user.id)
                            pass_filter, _ = should_process_message(unified_msg)
                            if pass_filter:
                                ctx = build_extraction_context(db, unified_msg, user_tz_str=user.timezone)
                                items = extractor.extract_deadlines(db, unified_msg, ctx)
                                for item in items:
                                    dec = decision_engine.process_item(db, item, unified_msg, user)
                                    if dec.action == "auto_add" and dec.target_task_id:
                                        t = db.query(TaskModel).filter_by(id=dec.target_task_id).first()
                                        if t:
                                            eid = gcal.create_event(t)
                                            t.calendar_provider = "google"
                                            t.calendar_event_id = eid
                                            db.commit()
                                            schedule_reminders_for_task(db, t, user)
            finally:
                db.close()
        except Exception as e:
            logger.debug(f"Telegram polling check: {e}")
        await asyncio.sleep(4)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Initializing Universal Deadline Agent database...")
    init_db()
    
    # Start background scheduler task
    reminder_task = asyncio.create_task(background_reminder_worker())
    telegram_task = asyncio.create_task(background_telegram_polling_worker())
    logger.info("Universal Deadline Agent started successfully.")
    
    yield
    
    # Shutdown
    reminder_task.cancel()
    telegram_task.cancel()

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

# Include API and Webhooks
app.include_router(api_router)
app.include_router(webhooks_router)

# Health endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "app": settings.APP_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }

# Mount static files for modern web dashboard
static_dir = Path(__file__).resolve().parent.parent / "static"
if static_dir.exists():
    app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

    @app.get("/")
    def serve_dashboard():
        index_file = static_dir / "index.html"
        if index_file.exists():
            return FileResponse(index_file)
        return {"message": "Universal Deadline Agent API running. Static dashboard not yet created."}
