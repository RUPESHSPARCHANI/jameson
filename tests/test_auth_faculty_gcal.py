from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from fastapi.testclient import TestClient

from app.main import app
from app.models.database import init_db, SessionLocal
from app.models.entities import User, TaskModel, FacultyAnnouncement, ConnectorModel
from app.calendar.google import GoogleCalendarProvider

client = TestClient(app)


def test_student_password_auth_lifecycle():
    init_db()
    # Unauthenticated /v1/auth/me must return 401
    res_unauth = client.get("/v1/auth/me")
    assert res_unauth.status_code == 401

    # Invalid password login must fail
    res_bad = client.post("/v1/auth/login", json={
        "email": "user@deadlineagent.ai",
        "password": "wrong-password"
    })
    assert res_bad.status_code == 401

    # Valid seeded student login succeeds and returns persistent session token + cookie
    res_ok = client.post("/v1/auth/login", json={
        "email": "user@deadlineagent.ai",
        "password": "student123"
    })
    assert res_ok.status_code == 200
    data = res_ok.json()
    assert data["user"]["role"] == "student"
    token = data["access_token"]
    assert len(token) > 20

    # Authenticated /v1/auth/me succeeds with Bearer token
    res_me = client.get("/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res_me.status_code == 200
    assert res_me.json()["email"] == "user@deadlineagent.ai"


def test_faculty_can_communicate_to_student():
    init_db()
    # Log in as student first and ensure student cannot broadcast as faculty
    st_login = client.post("/v1/auth/login", json={
        "email": "user@deadlineagent.ai",
        "password": "student123"
    }).json()
    st_headers = {"Authorization": f"Bearer {st_login['access_token']}"}

    res_forbidden = client.post("/v1/faculty/announce", headers=st_headers, json={
        "title": "Fake Notice",
        "message": "Should fail"
    })
    assert res_forbidden.status_code == 403

    # Log in as faculty
    fac_login = client.post("/v1/auth/login", json={
        "email": "faculty@deadlineagent.ai",
        "password": "faculty123"
    })
    assert fac_login.status_code == 200
    fac_headers = {"Authorization": f"Bearer {fac_login.json()['access_token']}"}

    future_due = (datetime.now(ZoneInfo("Asia/Kolkata")) + timedelta(days=2)).isoformat()
    res_pub = client.post("/v1/faculty/announce", headers=fac_headers, json={
        "course_code": "CS50",
        "title": "Project Milestone 2",
        "message": "Submit report PDF before deadline.",
        "target_student_email": "user@deadlineagent.ai",
        "due_at": future_due,
        "priority": "high"
    })
    assert res_pub.status_code == 200
    pub_data = res_pub.json()
    assert pub_data["students_notified"] >= 1
    assert pub_data["tasks_created"] >= 1
    ann_id = pub_data["announcement_id"]

    # Student sees the faculty announcement in their feed
    res_feed = client.get("/v1/announcements", headers=st_headers)
    assert res_feed.status_code == 200
    titles = [a["title"] for a in res_feed.json()]
    assert "Project Milestone 2" in titles

    # Cleanup synthetic test records
    db = SessionLocal()
    try:
        db.query(TaskModel).filter(TaskModel.title == "[CS50] Project Milestone 2").delete()
        db.query(FacultyAnnouncement).filter(FacultyAnnouncement.id == ann_id).delete()
        db.commit()
    finally:
        db.close()


def test_google_calendar_notification_payload_and_oauth_start():
    init_db()
    provider = GoogleCalendarProvider()
    due = datetime.now(ZoneInfo("Asia/Kolkata")).replace(tzinfo=None) + timedelta(days=2)
    task = TaskModel(
        id="gcal-notif-test",
        user_id="default-user",
        title="OS Assignment",
        due_at=due,
        timezone="Asia/Kolkata",
        source_channel="Faculty: Prof. Rao",
        source_quote="Submit OS assignment"
    )
    body = provider._build_event_body(task, attendee_email="student@example.com")
    assert body["reminders"]["useDefault"] is False
    methods = {ov["method"] for ov in body["reminders"]["overrides"]}
    assert "email" in methods
    assert "popup" in methods
    assert body["attendees"] == [{"email": "student@example.com"}]

    # Verify OAuth start generates valid Google authorization URL
    res_oauth = client.post("/v1/calendar/google/oauth/start", json={
        "client_id": "test-client-id.apps.googleusercontent.com",
        "client_secret": "test-client-secret"
    })
    assert res_oauth.status_code == 200
    auth_url = res_oauth.json()["auth_url"]
    assert "accounts.google.com/o/oauth2/v2/auth" in auth_url
    assert "calendar.events" in auth_url
    assert "access_type=offline" in auth_url

    # Cleanup pending_oauth test connector row
    db = SessionLocal()
    try:
        db.query(ConnectorModel).filter_by(type="google_calendar", status="pending_oauth").delete()
        db.commit()
    finally:
        db.close()
