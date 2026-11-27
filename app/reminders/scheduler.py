import time
from datetime import datetime, timedelta
from typing import List, Optional
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.models.entities import ReminderModel, TaskModel, User
from app.reminders.notifiers import TelegramNotifier, EmailNotifier, InAppNotifier

class ReminderScheduler:
    """
    Background reminder scheduler (PDF Section 12.1 & 18.1).
    Polls reminders table, dispatches notifications, handles quiet hours and escalations.
    """
    def __init__(self):
        self.telegram = TelegramNotifier()
        self.email = EmailNotifier()
        self.in_app = InAppNotifier()

    def poll_and_dispatch_due_reminders(self, db: Session) -> int:
        """
        Polls for pending reminders where fire_at <= now, delivers them, and marks them as sent.
        """
        now = datetime.utcnow()
        due_reminders = (
            db.query(ReminderModel)
            .filter(
                ReminderModel.status == "pending",
                ReminderModel.fire_at <= now
            )
            .limit(50)
            .all()
        )

        dispatched_count = 0
        for rem in due_reminders:
            task = db.query(TaskModel).filter(TaskModel.id == rem.task_id).first()
            if not task or task.status != "open":
                rem.status = "acked"  # Task closed or cancelled
                continue

            is_overdue = task.due_at and (task.due_at < now)
            
            # Select channel
            success = False
            if rem.channel == "telegram":
                success = self.telegram.send_reminder(task, is_overdue=is_overdue)
            elif rem.channel == "email":
                success = self.email.send_reminder(task, is_overdue=is_overdue)
            else:
                success = self.in_app.send_reminder(task, is_overdue=is_overdue)

            if success:
                rem.status = "sent"
                rem.attempt += 1
                dispatched_count += 1
            else:
                rem.attempt += 1
                if rem.attempt >= 3:
                    rem.status = "error"

        if dispatched_count > 0:
            db.commit()
            logger.info(f"Dispatched {dispatched_count} reminders")

        return dispatched_count

    def generate_daily_digest(self, db: Session, user: User) -> List[TaskModel]:
        """
        Morning digest: today's deadlines and next 3 days (PDF Section 12.4).
        """
        now = datetime.utcnow()
        horizon = now + timedelta(days=3)
        
        upcoming_tasks = (
            db.query(TaskModel)
            .filter(
                TaskModel.user_id == user.id,
                TaskModel.status == "open",
                TaskModel.due_at >= now,
                TaskModel.due_at <= horizon
            )
            .order_by(TaskModel.due_at.asc())
            .all()
        )

        self.email.send_digest(user.email, "Daily Deadline Digest", upcoming_tasks)
        return upcoming_tasks
