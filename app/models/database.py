from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from app.core.config import settings

# SQLite requires check_same_thread=False
connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    from app.models import entities  # ensure models are imported
    Base.metadata.create_all(bind=engine)
    
    # Ensure a default test/primary user exists
    db = SessionLocal()
    try:
        default_user = db.query(entities.User).filter_by(id="default-user").first()
        if not default_user:
            default_user = entities.User(
                id="default-user",
                email="user@deadlineagent.ai",
                timezone=settings.DEFAULT_TIMEZONE,
                locale=settings.DEFAULT_LOCALE,
                mode=settings.DEFAULT_MODE,
                quiet_hours_start=settings.QUIET_HOURS_START,
                quiet_hours_end=settings.QUIET_HOURS_END
            )
            db.add(default_user)
            db.commit()
        else:
            default_user.mode = "autopilot"
            db.commit()
    finally:
        db.close()
