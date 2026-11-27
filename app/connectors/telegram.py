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

    def test_connection(self, token: Optional[str] = None) -> Dict[str, Any]:
        """Test real connectivity with Telegram Bot API (getMe)."""
        tok = token or self.bot_token
        if not tok:
            return {"ok": False, "error": "No bot token configured"}
        try:
            import httpx
            with httpx.Client(timeout=10.0) as client:
                res = client.get(f"https://api.telegram.org/bot{tok}/getMe")
                data = res.json()
                if data.get("ok"):
                    bot_info = data["result"]
                    return {
                        "ok": True,
                        "bot_name": bot_info.get("first_name"),
                        "bot_username": bot_info.get("username")
                    }
                return {"ok": False, "error": data.get("description", "Invalid bot token")}
        except Exception as e:
            return {"ok": False, "error": str(e)}

    def poll(self, token: Optional[str] = None, offset: Optional[int] = None) -> tuple[List[Dict[str, Any]], Optional[int]]:
        """
        Poll updates from Telegram Bot API directly (PDF Section 5.1 & 5.3).
        Enables 100% real local testing without needing a public HTTPS webhook/ngrok.
        """
        tok = token or self.bot_token
        if not tok:
            return [], offset

        try:
            import httpx
            params = {"timeout": 2}
            if offset is not None:
                params["offset"] = offset

            with httpx.Client(timeout=10.0) as client:
                res = client.get(f"https://api.telegram.org/bot{tok}/getUpdates", params=params)
                if res.status_code == 200:
                    data = res.json()
                    if data.get("ok"):
                        updates = data.get("result", [])
                        next_offset = offset
                        if updates:
                            next_offset = updates[-1]["update_id"] + 1
                        return updates, next_offset
        except Exception:
            pass
        return [], offset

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
