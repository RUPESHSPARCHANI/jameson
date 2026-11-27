import base64
import hashlib
import hmac
import os
from cryptography.fernet import Fernet
from app.core.config import settings

def _get_fernet_key(secret: str) -> bytes:
    # Derive a valid 32-byte URL-safe base64 key from secret
    digest = hashlib.sha256(secret.encode()).digest()
    return base64.urlsafe_b64encode(digest)

_fernet = Fernet(_get_fernet_key(settings.ENCRYPTION_KEY))

def encrypt_token(plain_token: str) -> str:
    """Encrypt sensitive OAuth tokens or passwords at rest."""
    if not plain_token:
        return ""
    return _fernet.encrypt(plain_token.encode()).decode()

def decrypt_token(encrypted_token: str) -> str:
    """Decrypt stored sensitive token."""
    if not encrypted_token:
        return ""
    try:
        return _fernet.decrypt(encrypted_token.encode()).decode()
    except Exception:
        return ""

def verify_telegram_secret(header_token: str, expected_token: str) -> bool:
    """Verify Telegram X-Telegram-Bot-Api-Secret-Token."""
    if not header_token or not expected_token:
        return False
    return hmac.compare_digest(header_token, expected_token)

def verify_slack_signature(signature: str, timestamp: str, body: bytes, signing_secret: str) -> bool:
    """Verify Slack X-Slack-Signature using HMAC SHA256."""
    if not signature or not timestamp or not signing_secret:
        return False
    sig_basestring = f"v0:{timestamp}:{body.decode('utf-8', errors='ignore')}".encode()
    my_sig = "v0=" + hmac.new(signing_secret.encode(), sig_basestring, hashlib.sha256).hexdigest()
    return hmac.compare_digest(my_sig, signature)

def compute_content_hash(text: str) -> str:
    """Compute sha256 hash of message content for idempotency and deduplication."""
    return hashlib.sha256(text.strip().encode("utf-8")).hexdigest()
