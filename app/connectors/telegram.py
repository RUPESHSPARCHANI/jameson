import uuid
from typing import Dict, Any, List, Optional
from app.connectors.base import BaseConnector
from app.models.schemas import UnifiedMessage
from app.pipeline.normalize import normalize_raw_event
from app.core.security import verify_telegram_secret
from app.core.config import settings

class TelegramConnector(BaseConnector):
    type = "telegram"

    def __init__(self, bot_token: str = "", secret_token: str = ""):
        self.bot_token = bot_token or settings.TELEGRAM_BOT_TOKEN
        self.secret_token = secret_token or settings.TELEGRAM_WEBHOOK_SECRET

    def handle_webhook(self, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        # Verify secret token if present
        if headers and self.secret_token:
            sent_token = headers.get("x-telegram-bot-api-secret-token") or headers.get("X-Telegram-Bot-Api-Secret-Token")
            if sent_token and not verify_telegram_secret(sent_token, self.secret_token):
                return []

        # Return single message payload or list
        if "message" in payload or "channel_post" in payload:
            return [payload]
        return [payload]

    def to_unified(self, raw: Dict[str, Any], user_id: str = "default-user") -> UnifiedMessage:
        return normalize_raw_event(
            source=self.type,
            raw_payload=raw,
            user_id=user_id,
            connector_id="telegram-default"
        )


class GmailConnector(BaseConnector):
    type = "gmail"

    def handle_webhook(self, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        # Google Cloud Pub/Sub push notification format
        if "message" in payload and "data" in payload["message"]:
            return [payload]
        return [payload]

    def to_unified(self, raw: Dict[str, Any], user_id: str = "default-user") -> UnifiedMessage:
        return normalize_raw_event(
            source=self.type,
            raw_payload=raw,
            user_id=user_id,
            connector_id="gmail-default"
        )


class SlackConnector(BaseConnector):
    type = "slack"

    def handle_webhook(self, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        # Handles URL verification challenge and normal events
        if payload.get("type") == "url_verification":
            return [payload]
        if "event" in payload:
            return [payload]
        return [payload]

    def to_unified(self, raw: Dict[str, Any], user_id: str = "default-user") -> UnifiedMessage:
        return normalize_raw_event(
            source=self.type,
            raw_payload=raw,
            user_id=user_id,
            connector_id="slack-default"
        )


class WhatsAppConnector(BaseConnector):
    type = "whatsapp"

    def handle_webhook(self, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        return [payload]

    def to_unified(self, raw: Dict[str, Any], user_id: str = "default-user") -> UnifiedMessage:
        return normalize_raw_event(
            source=self.type,
            raw_payload=raw,
            user_id=user_id,
            connector_id="whatsapp-default"
        )


class UniversalIngestConnector(BaseConnector):
    type = "ingest"

    def handle_webhook(self, payload: Dict[str, Any], headers: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        return [payload]

    def to_unified(self, raw: Dict[str, Any], user_id: str = "default-user") -> UnifiedMessage:
        return normalize_raw_event(
            source=self.type,
            raw_payload=raw,
            user_id=user_id,
            connector_id="ingest-universal"
        )
