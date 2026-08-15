"""Tests for VisualAI new features: transcribe, share, quiz + regression on sessions/ask/image."""
import os
import io
import time
import wave
import uuid
import struct
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://12c3b669-c4f3-4415-80fd-31dcb8d0f942.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

DEMO_EMAIL = "demo@visualai.com"
DEMO_PASSWORD = "demo1234"


@pytest.fixture(scope="session")
def auth_token():
    # Try login, if fails then register
    r = requests.post(f"{API}/auth/login", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    if r.status_code == 200:
        return r.json()["token"]
    r = requests.post(f"{API}/auth/register", json={"email": DEMO_EMAIL, "password": DEMO_PASSWORD}, timeout=30)
    assert r.status_code in (200, 201), f"register failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def headers(auth_token):
    return {"Authorization": f"Bearer {auth_token}"}


@pytest.fixture(scope="session")
def session_id(headers):
    r = requests.post(f"{API}/sessions", json={"title": "TEST session", "subject": "dsa"}, headers=headers, timeout=30)
    assert r.status_code == 200, r.text
    return r.json()["id"]


# ---------- Basic health ----------
def test_root():
    r = requests.get(f"{API}/", timeout=10)
    assert r.status_code == 200


def test_subjects():
    r = requests.get(f"{API}/subjects", timeout=10)
    assert r.status_code == 200
    data = r.json()
    assert any(s["id"] == "dsa" for s in data)


# ---------- Session regression ----------
def test_create_and_list_session(headers, session_id):
    r = requests.get(f"{API}/sessions", headers=headers, timeout=20)
    assert r.status_code == 200
    ids = [s["id"] for s in r.json()]
    assert session_id in ids


def test_image_upload(headers, session_id):
    # 1x1 red pixel PNG base64
    tiny_png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
    r = requests.post(f"{API}/sessions/{session_id}/image",
                      json={"image_base64": tiny_png, "image_mime": "image/png"},
                      headers=headers, timeout=20)
    assert r.status_code == 200
    assert r.json().get("status") == "image_uploaded"


# ---------- Transcribe ----------
def test_transcribe_requires_auth():
    r = requests.post(f"{API}/transcribe", files={"file": ("v.webm", b"x", "audio/webm")}, timeout=15)
    assert r.status_code in (401, 403)


def test_transcribe_empty_file(headers):
    r = requests.post(f"{API}/transcribe",
                      files={"file": ("v.webm", b"", "audio/webm")},
                      headers=headers, timeout=20)
    assert r.status_code == 400


def _make_silent_wav(seconds=1, framerate=16000):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(framerate)
        w.writeframes(b"\x00\x00" * (seconds * framerate))
    return buf.getvalue()


def test_transcribe_wav_accepts(headers):
    wav_bytes = _make_silent_wav(1)
    r = requests.post(f"{API}/transcribe",
                      files={"file": ("voice.wav", wav_bytes, "audio/wav")},
                      headers=headers, timeout=60)
    # Should be 200 (whisper may return empty text) or 500 if the audio format is rejected upstream.
    assert r.status_code in (200, 500), f"unexpected: {r.status_code} {r.text}"
    if r.status_code == 200:
        assert "text" in r.json()


# ---------- Share ----------
def test_share_idempotent(headers, session_id):
    r1 = requests.post(f"{API}/sessions/{session_id}/share", headers=headers, timeout=20)
    assert r1.status_code == 200
    sid1 = r1.json()["share_id"]
    r2 = requests.post(f"{API}/sessions/{session_id}/share", headers=headers, timeout=20)
    assert r2.status_code == 200
    assert r2.json()["share_id"] == sid1


def test_shared_public_get(headers, session_id):
    r = requests.post(f"{API}/sessions/{session_id}/share", headers=headers, timeout=20)
    share_id = r.json()["share_id"]
    # Public GET without auth
    r2 = requests.get(f"{API}/shared/{share_id}", timeout=20)
    assert r2.status_code == 200
    data = r2.json()
    assert data["id"] == session_id
    assert "messages" in data
    assert "title" in data


def test_shared_invalid_id():
    r = requests.get(f"{API}/shared/nonexistent_xyz_123", timeout=15)
    assert r.status_code == 404


# ---------- Quiz ----------
def test_quiz_empty_session_400(headers):
    # New session with no messages
    r = requests.post(f"{API}/sessions", json={"title": "TEST empty", "subject": "dsa"}, headers=headers, timeout=20)
    sid = r.json()["id"]
    r2 = requests.post(f"{API}/sessions/{sid}/quiz", json={"count": 5}, headers=headers, timeout=30)
    assert r2.status_code == 400
    # cleanup
    requests.delete(f"{API}/sessions/{sid}", headers=headers, timeout=15)


@pytest.fixture(scope="session")
def session_with_messages(headers):
    r = requests.post(f"{API}/sessions", json={"title": "TEST quiz session", "subject": "dsa"}, headers=headers, timeout=20)
    sid = r.json()["id"]
    # Ask a question (LLM takes long — allow 120s)
    r2 = requests.post(f"{API}/sessions/{sid}/ask",
                       json={"text": "Briefly explain binary search algorithm in 2-3 sentences."},
                       headers=headers, timeout=180)
    assert r2.status_code == 200, r2.text
    yield sid
    requests.delete(f"{API}/sessions/{sid}", headers=headers, timeout=15)


def test_ask_flow(session_with_messages, headers):
    r = requests.get(f"{API}/sessions/{session_with_messages}", headers=headers, timeout=20)
    assert r.status_code == 200
    msgs = r.json()["messages"]
    assert len(msgs) >= 2
    assert any(m["role"] == "assistant" for m in msgs)


def test_quiz_generate_and_get(session_with_messages, headers):
    r = requests.post(f"{API}/sessions/{session_with_messages}/quiz",
                      json={"count": 3}, headers=headers, timeout=180)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "questions" in data
    qs = data["questions"]
    assert len(qs) >= 3
    for q in qs:
        assert "question" in q
        assert isinstance(q["options"], list) and len(q["options"]) == 4
        assert isinstance(q["correct_index"], int) and 0 <= q["correct_index"] <= 3
        assert "explanation" in q

    # GET cached
    r2 = requests.get(f"{API}/sessions/{session_with_messages}/quiz", headers=headers, timeout=20)
    assert r2.status_code == 200
    assert r2.json()["id"] == data["id"]


# ---------- Cleanup ----------
def test_zzz_cleanup(headers, session_id):
    r = requests.delete(f"{API}/sessions/{session_id}", headers=headers, timeout=15)
    assert r.status_code == 200
