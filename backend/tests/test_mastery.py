"""Mastery model tests: EWMA updates, weak-topic ranking, recommendation, depth hints (PART C spec)."""
import os
import uuid

import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"
ALPHA = 0.4
DEFAULT = 0.5

_db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
_created_user_ids = []


def _register():
    email = f"TEST_mastery_{uuid.uuid4().hex[:10]}@visualai.com"
    password = f"Pw_{uuid.uuid4().hex[:12]}"
    r = requests.post(f"{API}/auth/register", json={"email": email, "password": password}, timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    _created_user_ids.append(data["user"]["id"])
    return {"Authorization": f"Bearer {data['token']}"}


def _make_session_with_quiz(headers, subject="dsa", topics=("arrays", "stacks"), per_topic=2):
    r = requests.post(f"{API}/sessions", json={"title": "TEST_mastery", "subject": subject}, headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    sid = r.json()["id"]
    quiz_id = str(uuid.uuid4())
    questions = [
        {
            "id": str(uuid.uuid4()),
            "question": f"Question {i} about {t}?",
            "options": ["a", "b", "c", "d"],
            "correct_index": 0,
            "explanation": "",
            "topic": t,
        }
        for t in topics
        for i in range(per_topic)
    ]
    _db.sessions.update_one(
        {"id": sid},
        {"$set": {"quiz": {"id": quiz_id, "subject": subject, "questions": questions,
                           "created_at": "2026-01-01T00:00:00+00:00"}}},
    )
    return sid, quiz_id, len(questions)


def _attempt(headers, sid, quiz_id, answers):
    score = sum(1 for a in answers if a == 0)  # correct_index is always 0 in seeded quizzes
    r = requests.post(
        f"{API}/quiz-attempts",
        json={"session_id": sid, "quiz_id": quiz_id, "score": score, "total": len(answers), "answers": answers},
        headers=headers,
        timeout=30,
    )
    assert r.status_code == 200, r.text
    return r.json()


def _mastery_rows(headers, subject="dsa"):
    r = requests.get(f"{API}/mastery", headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    return {row["topic"]: row for row in r.json()["mastery"].get(subject, [])}


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    if _created_user_ids:
        _db.users.delete_many({"id": {"$in": _created_user_ids}})
        _db.sessions.delete_many({"user_id": {"$in": _created_user_ids}})
        _db.quiz_attempts.delete_many({"user_id": {"$in": _created_user_ids}})
        _db.mastery.delete_many({"user_id": {"$in": _created_user_ids}})


def test_mastery_requires_auth():
    r = requests.get(f"{API}/mastery", timeout=30)
    assert r.status_code == 401


def test_first_attempt_sets_mastery_from_default():
    headers = _register()
    sid, quiz_id, n = _make_session_with_quiz(headers, topics=("arrays",))
    _attempt(headers, sid, quiz_id, [0] * n)  # observed = 1.0
    row = _mastery_rows(headers)["arrays"]
    expected = (1 - ALPHA) * DEFAULT + ALPHA * 1.0  # moved toward observed by exactly ALPHA
    assert row["score"] == pytest.approx(expected, abs=1e-6)
    assert row["attempts"] == 1


def test_repeated_attempts_converge():
    headers = _register()
    sid, quiz_id, n = _make_session_with_quiz(headers, topics=("hashing",))
    scores = []
    for _ in range(3):
        _attempt(headers, sid, quiz_id, [0] * n)  # perfect every time
        scores.append(_mastery_rows(headers)["hashing"]["score"])
    assert scores[0] < scores[1] < scores[2] < 1.0
    assert [round(s, 4) for s in scores] == [0.7, 0.82, 0.892]


def test_weak_topics_sorted_ascending():
    headers = _register()
    sid, quiz_id, _ = _make_session_with_quiz(headers, topics=("arrays", "stacks"))
    # question order: arrays, arrays, stacks, stacks -> arrays all wrong, stacks all right
    _attempt(headers, sid, quiz_id, [1, 1, 0, 0])
    r = requests.get(f"{API}/quiz-attempts", headers=headers, timeout=30)
    assert r.status_code == 200
    weak = r.json()["stats"]["weak_topics"]
    assert len(weak) >= 2
    scores = [w["score"] for w in weak]
    assert scores == sorted(scores)
    assert weak[0]["topic"] == "arrays"
    assert len(weak) <= 10


def test_recommendation_is_weakest_seen_topic():
    headers = _register()
    sid, quiz_id, _ = _make_session_with_quiz(headers, topics=("sorting", "recursion"))
    # sorting all wrong, recursion all right -> sorting is the weakest seen topic
    _attempt(headers, sid, quiz_id, [2, 2, 0, 0])
    r = requests.get(f"{API}/quiz-attempts", headers=headers, timeout=30)
    rec = r.json()["stats"]["recommended_next"]
    assert rec is not None
    assert rec["subject"] == "dsa"
    assert rec["topic"] == "sorting"
    assert isinstance(rec["reason"], str) and rec["reason"]


def test_recommendation_cold_start_uses_curriculum():
    from curriculum import CURRICULUM

    headers = _register()  # no attempts, no mastery rows
    r = requests.get(f"{API}/quiz-attempts", headers=headers, timeout=30)
    assert r.status_code == 200
    stats = r.json()["stats"]
    assert stats["weak_topics"] == []
    rec = stats["recommended_next"]
    assert rec is not None
    assert rec["subject"] == "dsa"
    assert rec["topic"] == CURRICULUM["dsa"][0]
    assert isinstance(rec["reason"], str) and rec["reason"]


def test_topics_recorded_on_attempt():
    headers = _register()
    sid, quiz_id, n = _make_session_with_quiz(headers, topics=("trees", "graphs"))
    resp = _attempt(headers, sid, quiz_id, [0] * n)
    assert sorted(resp["topics"]) == ["graphs", "trees"]
    assert {m["topic"] for m in resp["mastery"]} == {"graphs", "trees"}
    # persisted on the attempt document too
    doc = _db.quiz_attempts.find_one({"id": resp["id"]})
    assert sorted(doc["topics"]) == ["graphs", "trees"]


def test_depth_hint_thresholds():
    from server import depth_hint

    standard = "Explain at standard depth."
    low = "Assume little prior knowledge; derive the idea fully before the solution."
    high = "Assume competence in this topic; omit elementary preliminaries and be concise."
    assert depth_hint(None) == standard
    assert depth_hint(0.0) == low
    assert depth_hint(0.39) == low
    assert depth_hint(0.40) == standard
    assert depth_hint(0.74) == standard
    assert depth_hint(0.75) == high
    assert depth_hint(1.0) == high
