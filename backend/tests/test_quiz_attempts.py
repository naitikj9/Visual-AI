"""Tests for VisualAI Quiz Attempts (history) endpoints."""
import os
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = os.environ.get("TEST_USER_EMAIL", "demo@visualai.com")
DEMO_PASSWORD = os.environ.get("TEST_USER_PASSWORD", "demo1234")


@pytest.fixture(scope="module")
def headers():
    r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    if r.status_code != 200:
        r = requests.post(f"{API}/auth/register", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def session_id(headers):
    r = requests.post(f"{API}/sessions", json={"title": "TEST_quiz_attempt", "subject": "dsa"}, headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    sid = r.json()["id"]
    yield sid
    requests.delete(f"{API}/sessions/{sid}", headers=headers, timeout=15)


def test_quiz_attempts_requires_auth():
    r = requests.get(f"{API}/quiz-attempts", timeout=15)
    assert r.status_code in (401, 403)

    r = requests.post(f"{API}/quiz-attempts", json={"session_id": "x", "quiz_id": "y", "score": 1, "total": 5}, timeout=15)
    assert r.status_code in (401, 403)


def test_create_quiz_attempt_success(headers, session_id):
    payload = {"session_id": session_id, "quiz_id": "quiz_test_1", "score": 4, "total": 5}
    r = requests.post(f"{API}/quiz-attempts", json=payload, headers=headers, timeout=20)
    assert r.status_code == 200, r.text
    data = r.json()
    assert data["score"] == 4
    assert data["total"] == 5
    assert data["percentage"] == 80
    assert data["session_title"] == "TEST_quiz_attempt"
    assert data["subject"] == "dsa"
    assert "id" in data
    assert "created_at" in data


def test_create_quiz_attempt_invalid_score(headers, session_id):
    # score > total
    r = requests.post(f"{API}/quiz-attempts",
                      json={"session_id": session_id, "quiz_id": "q", "score": 10, "total": 5},
                      headers=headers, timeout=15)
    assert r.status_code == 400


def test_create_quiz_attempt_invalid_total(headers, session_id):
    r = requests.post(f"{API}/quiz-attempts",
                      json={"session_id": session_id, "quiz_id": "q", "score": 0, "total": 0},
                      headers=headers, timeout=15)
    assert r.status_code == 400


def test_create_quiz_attempt_bogus_session(headers):
    r = requests.post(f"{API}/quiz-attempts",
                      json={"session_id": "nonexistent_xyz", "quiz_id": "q", "score": 3, "total": 5},
                      headers=headers, timeout=15)
    assert r.status_code == 404


def test_list_quiz_attempts(headers, session_id):
    # Ensure at least one attempt from prior test
    r = requests.get(f"{API}/quiz-attempts", headers=headers, timeout=20)
    assert r.status_code == 200
    data = r.json()
    assert "attempts" in data
    assert "stats" in data
    assert isinstance(data["attempts"], list)
    stats = data["stats"]
    assert "total_attempts" in stats
    assert "average" in stats
    assert "best" in stats
    assert stats["total_attempts"] >= 1
    # No _id leakage
    for a in data["attempts"]:
        assert "_id" not in a
        assert "percentage" in a
    # Verify desc order
    if len(data["attempts"]) >= 2:
        assert data["attempts"][0]["created_at"] >= data["attempts"][1]["created_at"]


def test_list_quiz_attempts_stats_math(headers, session_id):
    # Add a 2nd attempt with known score, verify stats
    requests.post(f"{API}/quiz-attempts",
                  json={"session_id": session_id, "quiz_id": "q2", "score": 5, "total": 5},
                  headers=headers, timeout=15)
    r = requests.get(f"{API}/quiz-attempts", headers=headers, timeout=20)
    data = r.json()
    pcts = [a["percentage"] for a in data["attempts"]]
    assert data["stats"]["best"] == max(pcts)
    assert data["stats"]["average"] == round(sum(pcts) / len(pcts))
    assert data["stats"]["total_attempts"] == len(data["attempts"])
