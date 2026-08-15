# VisualAI - Product Requirements Document

## Overview
VisualAI is an intelligent web-based AI tutor that allows users to upload images and ask questions about them in natural language. It uses GPT-4o for structured academic responses, Whisper for voice input, and supports quiz generation, PDF export, and public session sharing.

## Tech Stack
- **Frontend**: React, Tailwind CSS, Shadcn/UI, html2pdf.js
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **AI**: OpenAI GPT-4o + Whisper (whisper-1) via emergentintegrations (Emergent LLM Key)
- **Auth**: JWT (python-jose + passlib/bcrypt)

## Design
"Soft Utility / Swiss Contrast" theme — Vivid Cobalt (#0047FF) primary, Outfit (headings) + IBM Plex Sans (body) + JetBrains Mono (code). Split-screen auth page with library imagery. Glass top bar, pill buttons, floating rounded composer.

## Architecture
```
/app/
├── backend/
│   ├── .env (MONGO_URL, DB_NAME, EMERGENT_LLM_KEY, JWT_SECRET_KEY, JWT_ALGORITHM, JWT_EXPIRY_HOURS, CORS_ORIGINS)
│   ├── server.py (all endpoints)
│   └── tests/ (test_auth.py, test_new_features.py)
└── frontend/
    ├── .env (REACT_APP_BACKEND_URL, WDS_SOCKET_PORT)
    └── src/
        ├── App.js (routes: /login, /share/:shareId public, /* protected)
        ├── contexts/AuthContext.js
        ├── lib/api.js (axios, baseURL /api, Bearer interceptor)
        └── components/
            ├── AuthPage.js (split-screen), ChatInterface.js (voice/share/pdf/quiz),
            ├── QuizView.js, SharedView.js, PdfExportView.js,
            ├── Sidebar.js, Layout.js, MessageBubble.js, EmptyState.js,
            ├── SubjectPicker.js, ImageLightbox.js, ImageUpload.js, ui/
```

## DB Collections
- **users**: `{id, email, password_hash, created_at}`
- **sessions**: `{id, user_id, title, subject, image_base64, image_mime, messages[], share_id?, quiz?, created_at, updated_at}`

## API Endpoints
- Auth: POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- GET /api/subjects
- Sessions: POST/GET /api/sessions, GET/DELETE /api/sessions/{id}, PATCH .../subject, POST .../image, POST .../ask
- **NEW** POST /api/transcribe — Whisper voice transcription (multipart audio, auth)
- **NEW** POST /api/sessions/{id}/share — returns idempotent share_id; GET /api/shared/{share_id} — public read-only
- **NEW** POST /api/sessions/{id}/quiz — GPT-4o generates 5 MCQs (JSON validated, cached); GET returns cached quiz

## What's Been Implemented
- (earlier) MVP: auth, sessions, image upload, GPT-4o structured tutoring (DSA/DBMS), markdown/code rendering
- **June 2026 (this session)**:
  - Recovered lost .env files (backend was crash-looping); removed *.env from .gitignore (root cause of loss)
  - Complete premium UI refresh (cobalt theme, new fonts, split-screen auth, glass top bar, refreshed composer)
  - Voice input: MediaRecorder → /api/transcribe (Whisper) → fills input; recording/transcribing UI states
  - Export chat as PDF (client-side html2pdf.js with dedicated print layout)
  - Share sessions: public /share/:shareId read-only view, copy-link toast
  - Quiz generation: 5 MCQs from session content, score + explanations, regenerate
  - Optimized list_sessions with aggregation (deployment blocker fix)
  - Full E2E testing passed (iteration_6.json: 14/14 backend, 100% frontend)
  - Deployment readiness: PASS

## Backlog
- P1: Enable ML/OS/CN subjects (currently "coming soon")
- P2: Quiz history/analytics, streaming AI responses, dark mode toggle, rate limiting on LLM endpoints
- P2: Revoke share links, lightweight shared payload (exclude large image_base64)
