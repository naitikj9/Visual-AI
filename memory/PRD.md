# VisualAI - Product Requirements Document

## Overview
VisualAI is an intelligent web-based AI tutor that allows users to upload images and ask questions about them in natural language. It uses GPT-4o to generate structured academic responses.

## Tech Stack
- **Frontend**: React, Tailwind CSS, Shadcn/UI
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **AI**: OpenAI GPT-4o via emergentintegrations (Emergent LLM Key)
- **Auth**: JWT (python-jose + passlib/bcrypt)

## Architecture
```
/app/
├── backend/
│   ├── .env (MONGO_URL, DB_NAME, EMERGENT_LLM_KEY, JWT_SECRET_KEY, JWT_ALGORITHM, JWT_EXPIRY_HOURS)
│   ├── requirements.txt
│   ├── server.py
│   └── tests/test_auth.py
└── frontend/
    ├── .env (REACT_APP_BACKEND_URL)
    ├── src/
    │   ├── App.js (routing, auth guards)
    │   ├── App.css
    │   ├── index.css
    │   ├── contexts/AuthContext.js (auth state, token management)
    │   ├── lib/api.js (centralized axios with auth interceptor)
    │   └── components/
    │       ├── AuthPage.js (login/register)
    │       ├── ChatInterface.js
    │       ├── EmptyState.js
    │       ├── ImageLightbox.js
    │       ├── ImageUpload.js
    │       ├── Layout.js
    │       ├── MessageBubble.js
    │       ├── Sidebar.js
    │       ├── SubjectPicker.js
    │       └── ui/ (Shadcn components)
```

## DB Collections
- **users**: `{id, email, password_hash, created_at}`
- **sessions**: `{id, user_id, title, subject, image_base64, image_mime, messages: [{id, role, text, timestamp}], created_at, updated_at}`

## API Endpoints
- `POST /api/auth/register` — Register new user (returns JWT)
- `POST /api/auth/login` — Login (returns JWT)
- `GET /api/auth/me` — Get current user (protected)
- `GET /api/subjects` — List subjects (public)
- `GET /api/sessions` — List user sessions (protected)
- `POST /api/sessions` — Create session (protected)
- `GET /api/sessions/{id}` — Get session detail (protected)
- `DELETE /api/sessions/{id}` — Delete session (protected)
- `PATCH /api/sessions/{id}/subject` — Update subject (protected)
- `POST /api/sessions/{id}/image` — Upload image (protected)
- `POST /api/sessions/{id}/ask` — Ask question (protected)

## Completed Features (as of Mar 3, 2026)
- [x] Core AI tutor with image + text Q&A
- [x] Multi-subject support (DSA active, DBMS active, ML/OS/CN coming soon)
- [x] Structured 6-section response format
- [x] Polished, modern UI/UX with Manrope font
- [x] Session management (create, list, delete)
- [x] Image upload with inline drop zone near input
- [x] Subject picker dialog on new chat
- [x] Responsive layout with mobile sidebar drawer
- [x] **JWT Authentication** (email + password, register, login, protected routes, user-scoped sessions)
- [x] Logout with user info display in sidebar
- [x] **Code block rendering** with syntax highlighting, language labels, and copy buttons (react-markdown + react-syntax-highlighter)

## Upcoming Tasks (P1)
- [ ] Confirmation dialog before deleting a chat session
- [ ] Starter prompts on empty state page (3-4 popular questions)

## Future/Backlog (P2-P3)
- [ ] Enable "coming soon" subjects (ML, OS, CN)
- [ ] Export chat conversations as PDF
- [ ] Drag-and-drop image upload anywhere in chat area
