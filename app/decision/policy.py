from typing import Literal, Tuple
from app.core.config import settings
from app.models.entities import User
from app.models.schemas import ExtractedItem

def evaluate_confidence_policy(
    item: ExtractedItem,
    user: User,
    is_duplicate: bool = False
) -> Tuple[Literal["auto_add", "ask_user", "update_existing", "cancel_existing", "ignore", "log_only"], str]:
    """
    Determine agent action based on confidence policy, user mode, and ambiguities (PDF Section 10.2).
    Modes:
    - autopilot: auto-add when confident (>= 0.85 and no ambiguities)
    - ask_first: always send confirmation card (Add / Edit / Ignore)
    - digest: log for upcoming daily/weekly digest
    """
    if item.action == "cancel":
        return "cancel_existing", "Item is a cancellation notice; requiring user review/notice"

    if item.action == "update" or is_duplicate:
        return "update_existing", "Item is an update/modification of an existing task"

    if user.mode == "digest":
        return "log_only", "User is in digest-only mode; saving for next digest"

    has_ambiguities = bool(item.ambiguities and len(item.ambiguities) > 0)
    
    # Autopilot mode: >= 0.85 and no ambiguities
    if user.mode == "autopilot":
        if item.confidence >= settings.AUTO_ADD_THRESHOLD and not has_ambiguities:
            return "auto_add", f"High confidence ({item.confidence:.2f}) without ambiguities in autopilot mode"
        elif item.confidence >= settings.ASK_USER_THRESHOLD:
            reason = f"Moderate confidence ({item.confidence:.2f})" + (" with ambiguities" if has_ambiguities else "")
            return "ask_user", f"{reason}; requiring user confirmation card"
        else:
            return "log_only", f"Low confidence ({item.confidence:.2f}); logged for review"

    # Default ask_first mode
    if item.confidence >= settings.ASK_USER_THRESHOLD:
        return "ask_user", f"Confidence {item.confidence:.2f} in ask_first mode; sending confirmation card"

    return "log_only", f"Low confidence ({item.confidence:.2f}) below threshold"
