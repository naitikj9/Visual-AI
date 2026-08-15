"""Tests for the new Weak Topic Insights feature (per-subject stats in GET /api/quiz-attempts)."""
import os
import uuid
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


def _register_fresh_user():
    email = f"TEST_weak_{uuid.uuid4().hex[:10]}@visualai.com"
    password = f"Pw_{uuid.uuid4().hex[:12]}"
    r = requests.post(f"{API}/auth/register", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, r.text
    token = r.json()["token"]
    return {"Authorization": f"Bearer {token}"}, email


@pytest.fixture(scope="module")
def fresh_headers():
    hdrs, _ = _register_fresh_user()
    return hdrs


def _create_session(headers, title, subject):
    r = requests.post(f"{API}/sessions", json={"title": title, "subject": subject}, headers=headers, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _record(headers, session_id, score, total, quiz_id=None):
    payload = {
        "session_id": session_id,
        "quiz_id": quiz_id or f"TEST_{uuid.uuid4().hex[:8]}",
        "score": score,
        "total": total,
    }
    r = requests.post(f"{API}/quiz-attempts", json=payload, headers=headers, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()


# ---------------- Feature: subjects array ----------------

def test_empty_history_has_empty_subjects_array(fresh_headers):
    r = requests.get(f"{API}/quiz-attempts", headers=fresh_headers, timeout=20)
    assert r.status_code == 200
    stats = r.json()["stats"]
    assert stats["total_attempts"] == 0
    assert "subjects" in stats
    assert stats["subjects"] == []


def test_multi_subject_stats_sorted_ascending_by_average():
    hdrs, _ = _register_fresh_user()

    dsa_sid = _create_session(hdrs, "TEST_dsa_low", "dsa")
    dbms_sid = _create_session(hdrs, "TEST_dbms_high", "dbms")
    ml_sid = _create_session(hdrs, "TEST_ml_mid", "ml")

    # DSA: 2/10 (20%) and 4/10 (40%) -> avg 30, best 40
    _record(hdrs, dsa_sid, 2, 10)
    _record(hdrs, dsa_sid, 4, 10)
    # DBMS: 9/10 (90%) and 10/10 (100%) -> avg 95, best 100
    _record(hdrs, dbms_sid, 9, 10)
    _record(hdrs, dbms_sid, 10, 10)
    # ML: 6/10 (60%) -> avg 60
    _record(hdrs, ml_sid, 6, 10)

    r = requests.get(f"{API}/quiz-attempts", headers=hdrs, timeout=20)
    assert r.status_code == 200
    subjects = r.json()["stats"]["subjects"]

    # 3 subjects
    assert len(subjects) == 3
    # sorted asc by average -> dsa, ml, dbms
    assert [s["subject"] for s in subjects] == ["dsa", "ml", "dbms"]

    dsa = subjects[0]
    ml = subjects[1]
    dbms = subjects[2]

    assert dsa["attempts"] == 2 and dsa["average"] == 30 and dsa["best"] == 40
    assert ml["attempts"] == 1 and ml["average"] == 60 and ml["best"] == 60
    assert dbms["attempts"] == 2 and dbms["average"] == 95 and dbms["best"] == 100


def test_all_high_scores_still_returns_subjects_but_no_weakness_flag():
    """Backend always returns subjects; frontend hides callout when all >=80.
    Verify backend correctly reports all-high averages."""
    hdrs, _ = _register_fresh_user()
    dsa_sid = _create_session(hdrs, "TEST_dsa_high", "dsa")
    dbms_sid = _create_session(hdrs, "TEST_dbms_high2", "dbms")

    _record(hdrs, dsa_sid, 9, 10)   # 90%
    _record(hdrs, dbms_sid, 10, 10) # 100%

    r = requests.get(f"{API}/quiz-attempts", headers=hdrs, timeout=20)
    subjects = r.json()["stats"]["subjects"]
    assert len(subjects) == 2
    # lowest is dsa at 90
    assert subjects[0]["subject"] == "dsa"
    assert subjects[0]["average"] == 90
    assert all(s["average"] >= 80 for s in subjects)


def test_single_subject_history_returns_one_row():
    hdrs, _ = _register_fresh_user()
    sid = _create_session(hdrs, "TEST_single", "os")
    _record(hdrs, sid, 3, 10)  # 30%

    r = requests.get(f"{API}/quiz-attempts", headers=hdrs, timeout=20)
    subjects = r.json()["stats"]["subjects"]
    assert len(subjects) == 1
    assert subjects[0]["subject"] == "os"
    assert subjects[0]["average"] == 30
