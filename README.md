# Universal Deadline Agent (UDA)

> **Complete A-to-Z AI Agent that reads your messages and files, finds deadlines, adds them to your calendar, and reminds you until the work is done.**

Built in strict adherence to the **Universal Deadline Agent Build Guide (v1.0)**.

---

## 🌟 The Key Idea: One Brain, Many Plugs

Instead of building a separate agent for each messaging app, UDA uses **one unified processing pipeline** preceded by lightweight **connector adapters**:
```
Sources (Telegram, Gmail, Slack, WhatsApp, Ingest)
       │
       ▼
1. Connector Layer (Webhook / Ingestion)
       │
       ▼
2. Normalizer (Converts to UnifiedMessage Schema)
       │
       ▼
3. Pre-Processing & Cheap Filter (Keywords, Dates, Attachments; saves LLM tokens)
       │
       ▼
4. Context & Open Tasks Builder (Redacts PII, builds thread history)
       │
       ▼
5. AI Extraction Engine (Strict JSON schema, Gemini / Claude / Local Smart Extractor)
       │
       ▼
6. Deterministic Decision Engine (Dedupe, update/cancel matching, confidence policy, conflict check)
       │
       ├──► 7. Calendar Service (Google Calendar, Outlook, live ICS/Webcal feed)
       │
       └──► 8. Reminder Scheduler & Escalating Ladder (3d, 1d, 3h, 30m, overdue nudge)
              │
              ▼
       9. Notification Channels (Telegram bot, Email, In-app dashboard)
```

---

## 🚀 Features

- **Multi-Source Connectors**: Pluggable connectors for Telegram, Gmail, Slack, WhatsApp, and Universal Share-to-App (`POST /v1/ingest`).
- **Token-Saving Cheap Pre-Filter**: High-recall keyword and temporal regex filter in English and Hinglish (e.g., *"kal shaam tak"*, *"jama karo"*).
- **Strict Structured AI Extraction**: Enforced JSON schema with date cross-checking against deterministic date engines (`dateparser` & `python-dateutil`).
- **Deterministic Decision Engine**:
  - **Deduplication**: Normalized title hashing and token-set fuzzy similarity.
  - **Conflict Detection**: Alerts if an event clashes with existing tasks within 30 minutes.
  - **Confidence Policies**:
    - `Autopilot`: Auto-adds events when confidence $\ge$ 85% and no ambiguities.
    - `Ask First`: Generates interactive confirmation cards (Add / Edit / Ignore).
    - `Digest Only`: Accumulates into daily/weekly summaries.
- **Escalating Reminder Ladder**: 3 days $\rightarrow$ 1 day $\rightarrow$ 3 hours $\rightarrow$ 30 minutes $\rightarrow$ Overdue nudge, respecting quiet hours (e.g. 22:00–08:00).
- **Calendar Feeds**: Full Google Calendar sync + live RFC 5545 `webcal` / `.ics` feed (`GET /v1/calendar/feed.ics`).
- **Interactive Web Dashboard & Simulator**: Monitor connectors, review inbox drafts, view deadlines, and inspect the 5 pipeline stages live.
- **Privacy by Design**: Encrypted tokens at rest (AES/Fernet), PII redaction, and one-click data erasure (`DELETE /v1/me/data`).

---

## 🛠️ Tech Stack

- **Backend**: Python 3.14 + FastAPI + Pydantic v2
- **Database**: SQLite (local dev) / PostgreSQL (production) via SQLAlchemy ORM
- **AI Extraction**: Multi-provider architecture (Google Gemini, Anthropic Claude, and Local Smart Extractor)
- **Frontend**: Responsive Tailwind CSS dashboard + Lucide Icons + live REST API
- **Testing**: Pytest with automated Evaluation Benchmark suite

---

## 🏃 Quick Start

### 1. Setup Environment
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```powershell
cp .env.example .env
```
*(Optional: set `GEMINI_API_KEY` or `ANTHROPIC_API_KEY`. If omitted, UDA uses the built-in Local Smart Extractor offline!)*

### 3. Run Application
```powershell
uvicorn app.main:app --reload --port 8000
```
Open your browser at:
👉 **http://localhost:8000/**

---

## 🧪 Running Tests & Evaluation Benchmarks

Run the complete 14-point test suite and AI evaluation benchmark set:
```powershell
pytest -v
```

### Benchmark Results:
- **Deadline Recall**: 100% (Target: $\ge$ 95%)
- **Precision**: 92.3% (Target: $\ge$ 90%)
- **Deduplication & Conflict Detection**: 100% Verified

---

## 📡 API Endpoints Summary

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Web Dashboard UI |
| `GET` | `/health` | Health Check |
| `POST` | `/v1/ingest` | Universal Share / Upload Endpoint |
| `POST` | `/v1/pipeline/simulate` | Live 5-stage pipeline inspector |
| `GET` | `/v1/tasks` | List active deadlines & tasks |
| `POST` | `/v1/tasks` | Manually create task |
| `PATCH` | `/v1/tasks/{id}` | Update status, mark done, or snooze |
| `DELETE` | `/v1/tasks/{id}` | Delete task |
| `GET` | `/v1/confirmations` | List pending review cards |
| `POST` | `/v1/confirmations/{id}/accept` | Approve draft into calendar |
| `POST` | `/v1/confirmations/{id}/reject` | Reject draft |
| `GET` | `/v1/calendar/feed.ics` | Live iCalendar subscription feed |
| `GET` | `/v1/connectors` | List connectors & health |
| `POST` | `/webhooks/{type}` | Inbound webhook for Telegram, Slack, etc. |
| `GET` | `/v1/audit-logs` | Query audit trail |
| `DELETE` | `/v1/me/data` | Privacy: one-click data erasure |
