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

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info("Initializing Universal Deadline Agent database...")
    init_db()
    
    # Start background scheduler task
    reminder_task = asyncio.create_task(background_reminder_worker())
    logger.info("Universal Deadline Agent started successfully.")
    
    yield
    
    # Shutdown
    reminder_task.cancel()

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
