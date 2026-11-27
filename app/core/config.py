import os
from pathlib import Path
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseModel):
    APP_NAME: str = "Universal Deadline Agent"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'deadline_agent.db'}")
    
    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY", "uda-super-secret-key-32-chars-long-abc")
    ENCRYPTION_KEY: str = os.getenv("ENCRYPTION_KEY", "uda-encryption-secret-key-32b!")
    
    # User defaults
    DEFAULT_TIMEZONE: str = os.getenv("DEFAULT_TIMEZONE", "Asia/Kolkata")
    DEFAULT_LOCALE: str = os.getenv("DEFAULT_LOCALE", "en_IN")
    DEFAULT_MODE: str = os.getenv("DEFAULT_MODE", "ask_first")  # autopilot | ask_first | digest
    QUIET_HOURS_START: str = os.getenv("QUIET_HOURS_START", "22:00")
    QUIET_HOURS_END: str = os.getenv("QUIET_HOURS_END", "08:00")
    
    # LLM Settings
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "auto")  # auto | gemini | anthropic | mock
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "gemini-1.5-flash")
    LLM_TEMPERATURE: float = float(os.getenv("LLM_TEMPERATURE", "0.1"))
    
    # Confidence thresholds
    AUTO_ADD_THRESHOLD: float = 0.85
    ASK_USER_THRESHOLD: float = 0.50
    
    # Telegram Bot
    TELEGRAM_BOT_TOKEN: str = os.getenv("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_WEBHOOK_SECRET: str = os.getenv("TELEGRAM_WEBHOOK_SECRET", "telegram-secret-token")
    
    # Google Calendar
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_CLIENT_SECRET: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    
    # Storage
    STORAGE_DIR: str = os.getenv("STORAGE_DIR", str(BASE_DIR / "storage"))

settings = Settings()
