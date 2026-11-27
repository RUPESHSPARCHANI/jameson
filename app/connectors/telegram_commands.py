from datetime import datetime, timedelta
from typing import Dict, Any, Optional
import httpx
from sqlalchemy.orm import Session

from app.core.logging import logger
from app.models.entities import User, TaskModel, ConnectorModel, TaskHistory
from app.reminders.notifiers import TelegramNotifier

notifier = TelegramNotifier()


def handle_telegram_update(db: Session, update: Dict[str, Any], user: User, bot_token: str) -> bool:
    """
    Handles Telegram bot commands (/start, /upcoming, /today, /done, /snooze, /mode, /sources, /delete_data)
    and inline keyboard callback_queries (PDF Section 14.2).
    Returns True if the update was a command/callback (so it won't be sent to deadline extraction).
    """
    # 1. Handle Inline Keyboard Callback (Done / Snooze buttons)
    if "callback_query" in update:
        cb = update["callback_query"]
        cb_id = cb.get("id")
        data = cb.get("data", "")
        chat_id = str(cb.get("message", {}).get("chat", {}).get("id", ""))

        reply_msg = "Action processed."
        if data.startswith("done:"):
            task_id = data.split(":", 1)[1]
            task = db.query(TaskModel).filter_by(id=task_id).first()
            if task:
                task.status = "done"
                db.add(TaskHistory(task_id=task.id, change="status_done", old_value="open", new_value="done", by="user"))
                db.commit()
                reply_msg = f"✅ Marked *{task.title}* as done!"
        elif data.startswith("snooze:"):
            parts = data.split(":")
            if len(parts) == 3:
                task_id, hours = parts[1], int(parts[2])
                task = db.query(TaskModel).filter_by(id=task_id).first()
                if task and task.due_at:
                    task.due_at += timedelta(hours=hours)
                    db.add(TaskHistory(task_id=task.id, change="snoozed", old_value="", new_value=f"+{hours}h", by="user"))
                    db.commit()
                    reply_msg = f"⏰ Snoozed *{task.title}* by {hours}h."

        # Answer callback query + send confirmation
        if bot_token and cb_id:
            try:
                with httpx.Client(timeout=5.0) as client:
                    client.post(f"https://api.telegram.org/bot{bot_token}/answerCallbackQuery", json={"callback_query_id": cb_id})
            except Exception:
                pass
        if chat_id:
            notifier.send_text(reply_msg, chat_id=chat_id, bot_token=bot_token)
        return True

    # 2. Handle Slash Commands
    msg_obj = update.get("message") or update.get("channel_post")
    if not msg_obj:
        return False

    chat_id = str(msg_obj.get("chat", {}).get("id", ""))
    text = (msg_obj.get("text") or "").strip()

    # Auto-register chat_id for private/direct chats so reminders know where to send
    if chat_id and msg_obj.get("chat", {}).get("type") == "private" and user.telegram_chat_id != chat_id:
        user.telegram_chat_id = chat_id
        db.commit()
        logger.info(f"Registered user.telegram_chat_id={chat_id}")

    if not text.startswith("/"):
        return False

    cmd_parts = text.split()
    cmd = cmd_parts[0].split("@")[0].lower()

    if cmd in ("/start", "/connect"):
        user.telegram_chat_id = chat_id
        db.commit()
        notifier.send_text(
            "👋 *Universal Deadline Agent Connected!*\n\n"
            f"Current Mode: `{user.mode.upper()}`\n"
            "Forward messages, files, or add me to groups. I will extract deadlines, sync your calendar, and remind you.\n\n"
            "Commands:\n"
            "/upcoming - Next deadlines\n"
            "/today - Today's items\n"
            "/done `<id>` - Mark done\n"
            "/snooze `<id>` `2h` - Snooze\n"
            "/mode `<autopilot|ask_first|digest>` - Switch mode\n"
            "/sources - Connected sources",
            chat_id=chat_id,
            bot_token=bot_token
        )
        return True

    if cmd == "/upcoming":
        tasks = (
            db.query(TaskModel)
            .filter(TaskModel.user_id == user.id, TaskModel.status == "open")
            .order_by(TaskModel.due_at.asc())
            .limit(10)
            .all()
        )
        if not tasks:
            notifier.send_text("🎉 No upcoming deadlines!", chat_id=chat_id, bot_token=bot_token)
        else:
            lines = ["📅 *Upcoming Deadlines:*\n"]
            for t in tasks:
                due_s = t.due_at.strftime("%d %b %I:%M %p") if t.due_at else "TBD"
                lines.append(f"• `{t.id[:6]}` *{t.title}* — `{due_s}`")
            notifier.send_text("\n".join(lines), chat_id=chat_id, bot_token=bot_token)
        return True

    if cmd == "/today":
        now = datetime.utcnow()
        end_of_day = now.replace(hour=23, minute=59, second=59)
        tasks = (
            db.query(TaskModel)
            .filter(
                TaskModel.user_id == user.id,
                TaskModel.status == "open",
                TaskModel.due_at <= end_of_day
            )
            .order_by(TaskModel.due_at.asc())
            .all()
        )
        if not tasks:
            notifier.send_text("✨ Nothing due today!", chat_id=chat_id, bot_token=bot_token)
        else:
            lines = ["📌 *Today's Items:*\n"]
            for t in tasks:
                due_s = t.due_at.strftime("%I:%M %p") if t.due_at else "All day"
                lines.append(f"• `{t.id[:6]}` *{t.title}* — `{due_s}`")
            notifier.send_text("\n".join(lines), chat_id=chat_id, bot_token=bot_token)
        return True

    if cmd == "/done" and len(cmd_parts) >= 2:
        prefix = cmd_parts[1]
        task = db.query(TaskModel).filter(TaskModel.user_id == user.id, TaskModel.id.startswith(prefix)).first()
        if task:
            task.status = "done"
            db.commit()
            notifier.send_text(f"✅ Marked *{task.title}* as done!", chat_id=chat_id, bot_token=bot_token)
        else:
            notifier.send_text(f"❌ Task starting with `{prefix}` not found.", chat_id=chat_id, bot_token=bot_token)
        return True

    if cmd == "/snooze" and len(cmd_parts) >= 2:
        prefix = cmd_parts[1]
        hours = 2
        if len(cmd_parts) >= 3:
            try:
                hours = int(cmd_parts[2].lower().replace("h", ""))
            except Exception:
                hours = 2
        task = db.query(TaskModel).filter(TaskModel.user_id == user.id, TaskModel.id.startswith(prefix)).first()
        if task and task.due_at:
            task.due_at += timedelta(hours=hours)
            db.commit()
            notifier.send_text(f"⏰ Snoozed *{task.title}* by {hours}h.", chat_id=chat_id, bot_token=bot_token)
        else:
            notifier.send_text(f"❌ Task starting with `{prefix}` not found.", chat_id=chat_id, bot_token=bot_token)
        return True

    if cmd == "/mode" and len(cmd_parts) >= 2:
        new_mode = cmd_parts[1].lower()
        if new_mode in ("autopilot", "ask_first", "digest"):
            user.mode = new_mode
            db.commit()
            notifier.send_text(f"⚙️ Mode switched to `{new_mode}`.", chat_id=chat_id, bot_token=bot_token)
        else:
            notifier.send_text("Usage: `/mode autopilot` | `/mode ask_first` | `/mode digest`", chat_id=chat_id, bot_token=bot_token)
        return True

    if cmd == "/sources":
        conns = db.query(ConnectorModel).filter_by(user_id=user.id).all()
        if not conns:
            notifier.send_text("No external connectors configured yet.", chat_id=chat_id, bot_token=bot_token)
        else:
            lines = ["🔌 *Connected Sources:*\n"] + [f"• *{c.type}* (`{c.status}`)" for c in conns]
            notifier.send_text("\n".join(lines), chat_id=chat_id, bot_token=bot_token)
        return True

    return False
