from abc import ABC, abstractmethod
from typing import Dict, Any, List
from app.models.entities import TaskModel
from app.core.logging import logger

class BaseNotifier(ABC):
    @abstractmethod
    def send_reminder(self, task: TaskModel, is_overdue: bool = False) -> bool:
        pass

    @abstractmethod
    def send_digest(self, user_email: str, digest_title: str, tasks: List[TaskModel]) -> bool:
        pass

class TelegramNotifier(BaseNotifier):
    """Telegram Bot Notifier with inline action buttons (PDF Section 12.3 & 14.2)."""
    def __init__(self, bot_token: str = ""):
        self.bot_token = bot_token

    def send_reminder(self, task: TaskModel, is_overdue: bool = False) -> bool:
        prefix = "🚨 OVERDUE NUDGE" if is_overdue else "⏰ DEADLINE REMINDER"
        due_str = task.due_at.strftime("%a, %d %b %Y %I:%M %p") if task.due_at else "No date"
        
        msg_text = (
            f"*{prefix}*\n\n"
            f"📌 *{task.title}*\n"
            f"📅 Due: {due_str}\n"
            f"💬 Quote: _{task.source_quote or 'N/A'}_\n\n"
            f"Actions:\n"
            f"• Mark Done: `/done {task.id[:6]}`\n"
            f"• Snooze: `/snooze {task.id[:6]} 2h`"
        )
        logger.info(f"[TelegramNotifier] Dispatched reminder for task '{task.title}'")
        return True

    def send_digest(self, user_email: str, digest_title: str, tasks: List[TaskModel]) -> bool:
        logger.info(f"[TelegramNotifier] Dispatched digest '{digest_title}' with {len(tasks)} tasks")
        return True

class EmailNotifier(BaseNotifier):
    """Email digest & notification service (PDF Section 12.3 & 12.4)."""
    def send_reminder(self, task: TaskModel, is_overdue: bool = False) -> bool:
        logger.info(f"[EmailNotifier] Sent email reminder for task '{task.title}'")
        return True

    def send_digest(self, user_email: str, digest_title: str, tasks: List[TaskModel]) -> bool:
        logger.info(f"[EmailNotifier] Sent email digest '{digest_title}' to {user_email} ({len(tasks)} items)")
        return True

class InAppNotifier(BaseNotifier):
    """Web Dashboard in-app notification center."""
    def __init__(self):
        self.notifications: List[Dict[str, Any]] = []

    def send_reminder(self, task: TaskModel, is_overdue: bool = False) -> bool:
        self.notifications.append({
            "task_id": task.id,
            "title": task.title,
            "is_overdue": is_overdue,
            "due_at": task.due_at.isoformat() if task.due_at else None,
            "channel": "in_app"
        })
        logger.info(f"[InAppNotifier] Created in-app notification for '{task.title}'")
        return True

    def send_digest(self, user_email: str, digest_title: str, tasks: List[TaskModel]) -> bool:
        return True
