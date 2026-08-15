# VisualAI Auth Testing Guide (httpOnly Cookie JWT)

Auth uses httpOnly cookies as the primary transport, with Authorization Bearer header kept as a fallback for API tests.

## Endpoints
- POST /api/auth/register — sets `access_token` httpOnly cookie + returns {token, user}
- POST /api/auth/login — sets `access_token` httpOnly cookie + returns {token, user}
- POST /api/auth/logout — clears the cookie
- GET /api/auth/me — works with cookie OR Bearer header

## Cookie flow (curl)
```
curl -c /tmp/cookies.txt -X POST http://localhost:8001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@visualai.com","password":"demo1234"}'
cat /tmp/cookies.txt          # should contain access_token (HttpOnly)
curl -b /tmp/cookies.txt http://localhost:8001/api/auth/me   # returns user
curl -b /tmp/cookies.txt -X POST http://localhost:8001/api/auth/logout
```

## Bearer fallback (used by pytest suites)
```
TOKEN=$(curl -s -X POST http://localhost:8001/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"demo@visualai.com","password":"demo1234"}' | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")
curl -H "Authorization: Bearer $TOKEN" http://localhost:8001/api/auth/me
```

## Expected error codes
- Missing auth: 401 (Not authenticated)
- Invalid/expired token: 401
- Wrong credentials on login: 401
- Duplicate registration: 409

## Frontend
- No tokens in localStorage; axios uses `withCredentials: true` with same-origin baseURL "/api"
- AuthContext calls GET /auth/me on mount to restore session; logout POSTs /auth/logout

## Test credentials
See /app/memory/test_credentials.md (demo@visualai.com / demo1234; override via TEST_USER_EMAIL / TEST_USER_PASSWORD env vars in pytest suites).
