from app.connectors.base import BaseConnector
from app.connectors.telegram import (
    TelegramConnector, GmailConnector, SlackConnector,
    WhatsAppConnector, UniversalIngestConnector
)

CONNECTORS = {
    "telegram": TelegramConnector(),
    "gmail": GmailConnector(),
    "slack": SlackConnector(),
    "whatsapp": WhatsAppConnector(),
    "ingest": UniversalIngestConnector()
}

def get_connector(connector_type: str) -> BaseConnector:
    return CONNECTORS.get(connector_type, CONNECTORS["ingest"])

__all__ = [
    "BaseConnector",
    "TelegramConnector",
    "GmailConnector",
    "SlackConnector",
    "WhatsAppConnector",
    "UniversalIngestConnector",
    "CONNECTORS",
    "get_connector"
]
