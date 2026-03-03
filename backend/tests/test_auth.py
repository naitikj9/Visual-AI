"""
VisualAI Authentication Backend Tests
Tests for: JWT auth, register, login, me endpoint, and session protection
"""
import pytest
import requests
import os
import uuid

# Use localhost for direct backend testing (avoids ingress redirect issues)
BASE_URL = "http://localhost:8001"

class TestHealthCheck:
    """Verify backend is running"""
    
    def test_api_health(self):
        """GET /api/ returns 200 with correct message"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "VisualAI" in data["message"]
        print("✅ Health check passed")


class TestAuthRegister:
    """POST /api/auth/register tests"""
    
    def test_register_success(self):
        """Register a new user successfully returns JWT + user"""
        unique_email = f"TEST_user_{uuid.uuid4().hex[:8]}@example.com"
        payload = {"email": unique_email, "password": "testpass123"}
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "token" in data, "Missing token in response"
        assert "user" in data, "Missing user in response"
        assert isinstance(data["token"], str)
        assert len(data["token"]) > 0
        
        # Validate user data
        assert data["user"]["email"] == unique_email.lower()
        assert "id" in data["user"]
        print(f"✅ Register success for {unique_email}")
    
    def test_register_duplicate_email_rejected(self):
        """Duplicate email returns 409 Conflict"""
        # Use the existing test user
        payload = {"email": "test@example.com", "password": "password123"}
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        
        assert response.status_code == 409, f"Expected 409 for duplicate, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        print("✅ Duplicate email correctly rejected with 409")
    
    def test_register_short_password_rejected(self):
        """Password < 6 chars returns 400 Bad Request"""
        unique_email = f"TEST_short_{uuid.uuid4().hex[:8]}@example.com"
        payload = {"email": unique_email, "password": "12345"}  # Only 5 chars
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json=payload)
        
        assert response.status_code == 400, f"Expected 400 for short password, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "6" in data["detail"] or "character" in data["detail"].lower()
        print("✅ Short password correctly rejected with 400")


class TestAuthLogin:
    """POST /api/auth/login tests"""
    
    def test_login_success(self):
        """Login with valid credentials returns JWT + user"""
        payload = {"email": "test@example.com", "password": "password123"}
        
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Validate response structure
        assert "token" in data
        assert "user" in data
        assert isinstance(data["token"], str)
        assert len(data["token"]) > 0
        
        # Validate user data
        assert data["user"]["email"] == "test@example.com"
        assert "id" in data["user"]
        print("✅ Login success with valid credentials")
    
    def test_login_wrong_password_rejected(self):
        """Wrong password returns 401 Unauthorized"""
        payload = {"email": "test@example.com", "password": "wrongpassword"}
        
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        print("✅ Wrong password correctly rejected with 401")
    
    def test_login_nonexistent_user_rejected(self):
        """Login with nonexistent email returns 401"""
        payload = {"email": "nonexistent_user_9999@example.com", "password": "anypassword"}
        
        response = requests.post(f"{BASE_URL}/api/auth/login", json=payload)
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✅ Nonexistent user login correctly rejected with 401")


class TestAuthMe:
    """GET /api/auth/me tests"""
    
    @pytest.fixture
    def valid_token(self):
        """Get a valid JWT token for testing"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "test@example.com", "password": "password123"}
        )
        if response.status_code != 200:
            pytest.skip("Could not get auth token")
        return response.json()["token"]
    
    def test_me_with_valid_token(self, valid_token):
        """GET /api/auth/me returns user info with valid token"""
        headers = {"Authorization": f"Bearer {valid_token}"}
        
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "id" in data
        assert "email" in data
        assert data["email"] == "test@example.com"
        print("✅ /auth/me returns user info with valid token")
    
    def test_me_without_token_rejected(self):
        """GET /api/auth/me without token returns 403/401"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print("✅ /auth/me without token correctly rejected")
    
    def test_me_invalid_token_rejected(self):
        """GET /api/auth/me with invalid token returns 401"""
        headers = {"Authorization": "Bearer invalidtoken12345"}
        
        response = requests.get(f"{BASE_URL}/api/auth/me", headers=headers)
        
        assert response.status_code == 401, f"Expected 401, got {response.status_code}"
        print("✅ /auth/me with invalid token correctly rejected with 401")


class TestSessionsProtection:
    """Session endpoints should require auth"""
    
    @pytest.fixture
    def valid_token(self):
        """Get a valid JWT token for testing"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "test@example.com", "password": "password123"}
        )
        if response.status_code != 200:
            pytest.skip("Could not get auth token")
        return response.json()["token"]
    
    def test_get_sessions_without_auth_rejected(self):
        """GET /api/sessions without auth returns 401/403"""
        response = requests.get(f"{BASE_URL}/api/sessions")
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print("✅ GET /sessions without auth correctly rejected")
    
    def test_post_sessions_without_auth_rejected(self):
        """POST /api/sessions without auth returns 401/403"""
        response = requests.post(
            f"{BASE_URL}/api/sessions",
            json={"title": "Test", "subject": "dsa"}
        )
        
        assert response.status_code in [401, 403], f"Expected 401/403, got {response.status_code}"
        print("✅ POST /sessions without auth correctly rejected")
    
    def test_get_sessions_with_auth_succeeds(self, valid_token):
        """GET /api/sessions with valid token returns user's sessions"""
        headers = {"Authorization": f"Bearer {valid_token}"}
        
        response = requests.get(f"{BASE_URL}/api/sessions", headers=headers)
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert isinstance(data, list)
        print(f"✅ GET /sessions with auth returns sessions list (count: {len(data)})")
    
    def test_post_sessions_with_auth_creates_session(self, valid_token):
        """POST /api/sessions with valid token creates session with user_id"""
        headers = {"Authorization": f"Bearer {valid_token}"}
        payload = {"title": "TEST_AuthSession", "subject": "dsa"}
        
        response = requests.post(
            f"{BASE_URL}/api/sessions",
            json=payload,
            headers=headers
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "id" in data
        assert data["subject"] == "dsa"
        assert "user_id" in data
        assert len(data["user_id"]) > 0
        
        # Cleanup: delete the test session
        session_id = data["id"]
        requests.delete(f"{BASE_URL}/api/sessions/{session_id}", headers=headers)
        print("✅ POST /sessions creates session with user_id")
    
    def test_sessions_are_user_scoped(self, valid_token):
        """Verify sessions are scoped to the authenticated user"""
        headers = {"Authorization": f"Bearer {valid_token}"}
        
        # Create a session
        create_response = requests.post(
            f"{BASE_URL}/api/sessions",
            json={"title": "TEST_UserScoped", "subject": "dsa"},
            headers=headers
        )
        assert create_response.status_code == 200
        session_id = create_response.json()["id"]
        
        # List sessions - should include our new session
        list_response = requests.get(f"{BASE_URL}/api/sessions", headers=headers)
        assert list_response.status_code == 200
        sessions = list_response.json()
        session_ids = [s["id"] for s in sessions]
        assert session_id in session_ids, "Created session should be in user's list"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/sessions/{session_id}", headers=headers)
        print("✅ Sessions are correctly user-scoped")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
