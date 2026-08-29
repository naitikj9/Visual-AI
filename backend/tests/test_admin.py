"""Admin role + analytics endpoint tests."""
import os
import uuid

import requests
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_EMAIL = os.environ["ADMIN_EMAIL"]
ADMIN_PASSWORD = os.environ["ADMIN_PASSWORD"]


def _admin_headers():
    r = requests.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=30)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}, r.json()


def _register_regular():
    email = f"TEST_admin_{uuid.uuid4().hex[:10]}@visualai.com"
    r = requests.post(f"{API}/auth/register", json={"email": email, "password": f"Pw_{uuid.uuid4().hex[:12]}"}, timeout=30)
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_analytics_requires_auth():
    r = requests.get(f"{API}/admin/analytics", timeout=30)
    assert r.status_code in (401, 403)


def test_analytics_forbidden_for_regular_user():
    headers = _register_regular()
    r = requests.get(f"{API}/admin/analytics", headers=headers, timeout=30)
    assert r.status_code == 403


def test_admin_login_and_me_flag():
    headers, login_data = _admin_headers()
    assert login_data["user"]["is_admin"] is True
    r = requests.get(f"{API}/auth/me", headers=headers, timeout=30)
    assert r.status_code == 200
    assert r.json()["is_admin"] is True


def test_regular_user_me_flag_false():
    headers = _register_regular()
    r = requests.get(f"{API}/auth/me", headers=headers, timeout=30)
    assert r.status_code == 200
    assert r.json()["is_admin"] is False


def test_analytics_payload_shape():
    headers, _ = _admin_headers()
    r = requests.get(f"{API}/admin/analytics", headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    totals = data["totals"]
    for key in (
        "students", "active_students", "new_signups", "engagement_rate",
        "sessions", "questions", "quiz_attempts", "average_score", "best_score",
        "avg_attempts_per_active",
    ):
        assert key in totals
        assert totals[key] >= 0
    assert isinstance(data["subject_breakdown"], list)
    assert isinstance(data["weakest_topics"], list)
    assert isinstance(data["score_distribution"], list)
    assert len(data["daily_activity"]) == 30
    for day in data["daily_activity"]:
        assert set(day.keys()) == {"date", "sessions", "attempts", "active_students", "signups"}
