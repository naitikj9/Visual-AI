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
- **quiz_attempts**: `{id, user_id, session_id, session_title, subject, quiz_id, score, total, topics[], percentage, created_at}`
- **mastery**: `{user_id, subject, topic, score (running avg %), attempts, updated_at}`

## API Endpoints
- Auth: POST /api/auth/register, POST /api/auth/login (both set httpOnly `access_token` cookie + return token in body), POST /api/auth/logout (clears cookie), GET /api/auth/me — auth is cookie-first with Bearer header fallback; missing auth = 401
- GET /api/subjects
- Sessions: POST/GET /api/sessions, GET/DELETE /api/sessions/{id}, PATCH .../subject, POST .../image, POST .../ask
- **NEW** POST /api/transcribe — Whisper voice transcription (multipart audio, auth)
- **NEW** POST /api/sessions/{id}/share — returns idempotent share_id; GET /api/shared/{share_id} — public read-only
- **NEW** POST /api/sessions/{id}/quiz — GPT-4o generates 5 MCQs (JSON validated, cached); GET returns cached quiz
- **NEW** POST /api/quiz-attempts — record quiz score + per-question answers (validated; updates per-topic mastery); GET /api/quiz-attempts — attempts + stats (total/average/best + per-subject breakdown weakest-first + ranked topic mastery + recommended_topic)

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
- **June 2026 (feature iteration 2)**:
  - Dark mode: ThemeContext + toggle in sidebar (localStorage persisted), dark palette per design guidelines, dark syntax highlighting (oneDark), dark-aware quiz/history styles
  - Quiz History: db.quiz_attempts collection, auto-recorded on quiz submit, dashboard with stats cards (attempts/average/best), recharts progress line chart, attempts list — sidebar "Quiz History" nav
  - Fixed dormant null-pointer bug in /app/frontend/plugins/visual-edits/babel-metadata-plugin.js (line ~936) that broke webpack build
  - Fixed nested-button hydration warning in MessageBubble CopyButton
  - E2E testing passed (iteration_7.json: 7/7 backend, 100% frontend)
- **June 2026 (feature iteration 3)**:
  - Weak Topic Insights: per-subject stats in GET /api/quiz-attempts (subjects[] sorted by average asc); "Focus Areas" section in Quiz History with weakest-topic callout, color-coded subject bars, "Needs revision" badge, and "Revise now" button that opens a new chat in that subject
  - Verified by testing agent (iteration_8.json): backend 4/4 new + 7/7 regression, frontend 100% across 3 user scenarios (single subject, multi-subject weakest-first, all-high hides callout); duplicate-register "bug" flagged was a false positive (409 confirmed)
- **June 2026 (code review fixes)**:
  - AUTH MIGRATION: JWT moved from localStorage to httpOnly cookies (Secure, SameSite=lax, cookie-first with Bearer fallback for tests); new POST /api/auth/logout; axios withCredentials; AuthContext restores session via GET /auth/me; 422 error formatting on AuthPage
  - Component refactor: ChatInterface (500+ lines) split into ChatTopBar.js + Composer.js (owns voice recording); QuizView split with QuizQuestionCard.js; deleted unused ImageUpload.js
  - Backend refactor: ask_question/generate_quiz extracted into helpers (build_tutor_system_message, build_conversation_prompt, append_message, parse_quiz_questions); quiz questions now get server-generated UUID ids (used as React keys)
  - Test hygiene: credentials via TEST_USER_EMAIL/TEST_USER_PASSWORD env vars, removed hardcoded URL fallback, random passwords for fresh test users; Layout console.error removed (toasts instead); empty catches documented/handled; /app/auth_testing.md added
  - NOT applied (justified): analyzer's "missing hook deps" were mostly false positives (module imports/globals/refs are not reactive deps — ESLint exhaustive-deps compiles clean); Sidebar skeleton index keys kept (static placeholders)
  - Full regression passed (iteration_9.json): 40/40 backend pytest, 100% frontend E2E
- **June 2026 (code review round 2 — frontend only)**:
  - Custom hooks extracted: hooks/useVoiceRecorder.js, hooks/usePdfExport.js, hooks/useQuiz.js
  - Component splits: Composer → RecordingBar/TranscribingBar/StagedImagePreview; QuizQuestionCard → OptionButton + optionClasses/letterClasses helpers; Sidebar → SessionItem/SessionSkeletons/NoSessions + getSessionIcon
  - Nested ternaries flattened (Sidebar, QuizView scoreMessage, QuizQuestionCard, Layout renderMainContent, Composer)
  - Perf: AuthContext/ThemeContext values memoized (useMemo/useCallback); MessageBubble MARKDOWN_COMPONENTS + code style constants module-level; QuizHistory chart config constants
  - Magic numbers named (MS_PER_MINUTE, MIN_AUDIO_BLOB_BYTES, MAX_IMAGE_SIZE_MB, GOOD/OK_SCORE_PCT, A4_CONTENT_WIDTH_PX, etc.); error logging added to intentional catches
  - Hook-dependency findings again skipped as false positives (refs/setState/module imports are stable per React rules)
  - Frontend regression passed (iteration_10.json): 100%, all flows verified
- **June 2026 (PDD gap features — user's capstone docs)**:
  - User uploaded capstone PDD (docx/pptx); gap analysis found 2 promised-but-missing features, both implemented:
  - Per-Topic Mastery Model: quiz questions LLM-tagged with `topic`; POST /quiz-attempts accepts answers[] → compute_topic_results + update_mastery (running-average % in db.mastery); GET /quiz-attempts stats include ranked `topics` + `recommended_topic` (weakest <80)
  - Personalisation Layer: get_learner_profile injects LEARNER PROFILE (beginner/intermediate/advanced + weak topics) into tutor system prompt in ask_question; cold-start = no injection
  - Quiz History UI: "Recommended next topic" card with Start learning button (creates session in that subject) + "Topic Mastery" ranked bars section
  - README fully updated with all built features (was partially corrupted/reverted — repaired duplicate tail, updated Key Features/API/live-demo URL)
  - Verified by testing agent (iteration_11.json): 7/7 new backend tests + 100% frontend
  - NOTE: app is DEPLOYED to production (https://rebase-deploy.emergent.host); preview changes require redeploy to go live

- **June 2026 (Capstone alignment — Parts A-D COMPLETE)**:
  - Part A-C (previous fork): curriculum.py taxonomy, EWMA mastery in db.mastery (unique compound index user_id+subject+topic), GET /api/mastery, adaptive depth hints in tutor prompt, Progress panel UI, 8 new pytest tests (48/48 total pass)
  - Part D (this fork): README.md corrected — httpOnly cookie auth flow (no localStorage/interceptor claims), 48 automated backend tests with per-file breakdown, Deployment=Emergent (Cloudflare removed), /api/mastery + mastery collection added to API reference, directory structure updated (curriculum.py, tests/)
  - Git cleanup: memory/test_credentials.md removed from git tracking (git rm --cached) + added to .gitignore; file kept locally for testing agents
  - Frontend regression passed (iteration_12.json): 100% — Progress panel (stats, recommended topic, Focus Areas, chart, attempts), Start learning flow, chat/AI response, session switch/delete, dark mode persistence, logout/auth redirects
  - Data note (not a bug): demo user's 3 old quiz attempts predate the mastery collection, so topic-mastery-section is hidden for them (renders only when mastery rows exist; wiring verified by test_mastery.py)

- **June 2026 (code review round 3 — external report applied)**:
  - Applied: console.error removed (usePdfExport, AuthContext, Layout); MessageBubble precomputed CODE_BLOCK_STYLES + `node` prop excluded from DOM spread; PdfExportView markdown components hoisted to module constant
  - Complexity splits: Layout → hooks/useSessions.js (session CRUD + stale-response guards); ChatInterface → ChatMessages.js + hooks/useImageAttachment.js; QuizHistory → components/progress/{StatCards,RecommendedTopicCard,FocusAreas,WeakTopicsMastery,ScoreProgressChart,AttemptsList,progressUtils}; AuthPage → AuthForm.js + AuthVisualPanel.js; useVoiceRecorder buildRecordingBlob helper; backend adaptive_depth_hint() + build_quiz_prompt() extracted
  - BONUS BUG FIX: stale-session race — sending a question in chat A then switching to chat B no longer refreshes the wrong view (activeIdRef guards in useSessions); session switch now shows a loader instead of stale messages
  - SKIPPED (false positives, justified): Python `is None`/`is not None` → `==` (PEP 8 correct idiom, `== None` is ruff E711); "missing hook deps" (module imports/constants/refs/setState are not reactive deps — CRA ESLint exhaustive-deps compiles clean)
  - Verified: 48/48 backend pytest post-refactor + full frontend regression 100% (iteration_13.json), all data-testids preserved
- **Pending from security audit + internal code review (user has not picked yet)**:
  - MEDIUM: server-side quiz score recompute (client score trusted), atomic EWMA mastery update (read-modify-write race)
  - Security: rate limiting on LLM endpoints, CORS allowlist, login throttling, demo password rotation (still in old git history), image upload MIME/size validation

- **June 2026 (Admin Analytics Dashboard)**:
  - Backend: is_admin flag on users, require_admin dependency, admin seeded on startup from ADMIN_EMAIL/ADMIN_PASSWORD (backend/.env; admin@visualai.com), /auth/me + login now return is_admin
  - GET /api/admin/analytics: totals (students/sessions/questions/quiz attempts/avg/best), subject breakdown, 30-day daily activity, top-10 weakest topics platform-wide (mastery aggregate)
  - Frontend: /admin route (AdminRoute guard — non-admin redirects to /), admin-only "Analytics" sidebar button, components/admin/{AdminDashboard,AdminStatCards,ActivityChart,SubjectBreakdown,WeakestTopicsPlatform}
  - Seed: /app/backend/seed_admin_demo.py — 18 fake students (password student123, marked seed_demo:true) with sessions/attempts/mastery spread over 30 days
  - Tests: tests/test_admin.py (5 new) — 53/53 pytest pass; curl verified 403 for non-admin; screenshots verified admin sees dashboard, demo user sees no button and /admin redirects

- **June 2026 (DBMS off + Analytics scale-up)**:
  - DBMS subject deactivated: /api/subjects active:false (shows under "Coming soon"), SubjectPicker DSA-only, REVISABLE_SUBJECTS=["dsa"]; existing DBMS chats keep working; README updated
  - Analytics data scaled: seed_admin_demo.py rewritten — 1960 new students (total ~2004), 376 active in 30d, 943 sessions, 1299 attempts, 2159+ mastery rows; batched insert_many; idempotent (skips if >=1000 seeded)
  - New metrics in GET /api/admin/analytics: active_students (30d distinct), new_signups (30d), engagement_rate, avg_attempts_per_active, daily_activity now has active_students + signups per day, score_distribution buckets (0-39/40-59/60-79/80-100)
  - Frontend: 10 stat cards, ActivityChart with 3 series (sessions/attempts/active students), new SignupsChart (bar), new ScoreDistribution component
  - Tested: 5/5 admin pytest (payload shape updated), curl verified totals, screenshots verified full dashboard render

- **June 2026 (code review round 4 — external report applied)**:
  - Backend: seed_admin_demo.py password moved to SEED_STUDENT_PASSWORD env (backend/.env); admin_analytics split into 5 helpers (_analytics_totals/_subject_breakdown/_daily_activity/_score_distribution/_weakest_topics + _daily_counts/_daily_user_sets); test_admin.py `is True/False` asserts → truthiness
  - Frontend: new hooks/useShareSession.js (share+clipboard out of ChatInterface); new components/MobileHeader.js (out of Layout); Sidebar split into SidebarHeader/SidebarFooter; QuizView into QuizLoading/QuizScoreBanner/QuizFooterActions; SharedView into SharedHeader/SharedNotFound/CenteredLoader; empty catches now show toast feedback (AuthContext logout, Layout fetchSubjects)
  - SKIPPED (false positives, same as rounds 1-3): `is None`/`is not None` idioms (server.py 645/963, curriculum.py, test_mastery.py); 22 "missing hook deps" (module imports/constants/refs — CRA ESLint exhaustive-deps compiles with zero warnings)
  - Verified: testing agent iteration_15.json — backend 53/53 pytest + curl, frontend 100% (chat, share, quiz, progress, admin dashboard, dark mode, mobile drawer, logout) — zero regressions

## Backlog
- P1: Enable ML/OS/CN subjects (currently "coming soon")
- P2: Quiz attempt dedup (unique user_id+quiz_id) & pagination on /api/quiz-attempts
- P2: Streaming AI responses, rate limiting on LLM endpoints
- P2: Revoke share links, lightweight shared payload (exclude large image_base64)
- P2: Split server.py (650 lines) into routers/ modules
- P2: Voice replies (TTS reads answers aloud)
