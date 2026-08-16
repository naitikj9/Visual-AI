# VisualAI - Intelligent Academic Tutor

An AI-powered web application that serves as an intelligent academic tutor for Computer Science students. Students can ask questions via text or upload images (diagrams, code screenshots, handwritten notes) and receive detailed, structured explanations powered by GPT-4o.

**Live Demo:** Deployed on Cloudfare(https://smart-image-ask.emergent.host)

---

## Table of Contents

1. [Introduction](#introduction)
2. [Problem Statement](#problem-statement)
3. [System Architecture](#system-architecture)
4. [Methodology](#methodology)
5. [End-to-End Workflow](#end-to-end-workflow)
6. [Testing & Validation](#testing--validation)
7. [Setup & Deployment](#setup--deployment)
8. [API Reference](#api-reference)

---

## Introduction

VisualAI bridges the gap between static educational content and personalized tutoring. Traditional study materials lack interactivity -- students often get stuck on a concept and have no immediate way to get a tailored explanation. VisualAI solves this by providing an always-available AI tutor that understands both text and visual inputs.

### Key Features

- **Multi-modal Input** -- Ask questions via text or upload images (diagrams, code, handwritten problems)
- **Subject-Specific Tutoring** -- Specialized tutors for DSA and DBMS with domain-aware prompts
- **Structured First Response** -- Initial answers follow a 6-section academic format (Problem Statement, Approaches, Complexity Analysis, Code, Code Explanation, Summary)
- **Conversational Follow-ups** -- Follow-up questions get natural, context-aware responses like a real tutor
- **Syntax-Highlighted Code** -- Code blocks render with proper highlighting and one-click copy
- **Collapsible Code Sections** -- Code blocks are collapsed by default with a toggle button for clean readability
- **JWT Authentication** -- Secure user accounts with email/password registration and login
- **Session Management** -- Create, switch between, and delete chat sessions
- **Responsive Design** -- Works seamlessly on desktop and mobile

---

## Problem Statement

Computer Science students frequently need help understanding complex concepts, algorithms, and database theory. Existing solutions have limitations:

| Problem | Impact |
|---|---|
| Static textbooks lack interactivity | Students can't ask follow-up questions |
| Generic AI chatbots lack domain expertise | Responses aren't structured for learning |
| No image-based Q&A support | Students can't ask about diagrams or handwritten problems |
| No conversation continuity | Every question is treated in isolation |

**VisualAI addresses these gaps** by combining a vision-language AI model with domain-specific system prompts, structured response formatting, and persistent conversation sessions -- all wrapped in a modern, accessible web interface.

---

## System Architecture

```
+---------------------------+          +---------------------------+
|       Frontend (React)    |          |    Backend (FastAPI)       |
|                           |          |                           |
|  Auth Page (Login/Signup) |  HTTPS   |  /api/auth/* (JWT Auth)   |
|  Layout + Sidebar         +--------->+  /api/sessions/* (CRUD)   |
|  ChatInterface            |  JSON    |  /api/sessions/:id/ask    |
|  MessageBubble (Markdown) |<---------+  /api/sessions/:id/image  |
|  SubjectPicker            |          |                           |
+---------------------------+          +----------+----------------+
                                                  |
                                       +----------v----------------+
                                       |      MongoDB              |
                                       |                           |
                                       |  users: {id, email,       |
                                       |    password_hash}         |
                                       |                           |
                                       |  sessions: {id, user_id,  |
                                       |    subject, messages[],   |
                                       |    image_base64}          |
                                       +---------------------------+
                                                  |
                                       +----------v----------------+
                                       |   OpenAI GPT-4o API       |
                                       |       |
                                       +---------------------------+
```

### Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | React 18, Tailwind CSS, Shadcn/UI | UI framework, styling, component library |
| State Mgmt | React Context (AuthContext) | Authentication state, token management |
| Markdown | react-markdown + react-syntax-highlighter | Rendering AI responses with code blocks |
| Backend | FastAPI (Python) | REST API server |
| Database | MongoDB (via Motor async driver) | User accounts, chat sessions, messages |
| Auth | JWT (python-jose + passlib/bcrypt) | Stateless token-based authentication |
| AI | OpenAI GPT-4o | Text + Vision understanding |
| Deployment |Cloudflare | Hosting, CI/CD, preview environments |

### Directory Structure

```
/app
+-- backend/
|   +-- server.py            # FastAPI app -- auth, sessions, AI endpoints
|   +-- requirements.txt     # Python dependencies
|   +-- .env                 # MONGO_URL, JWT_SECRET_KEY, OpenAI_LLM_KEY
|
+-- frontend/
|   +-- src/
|   |   +-- App.js           # Root -- routing, auth guards
|   |   +-- contexts/
|   |   |   +-- AuthContext.js    # Auth state, token persistence
|   |   +-- lib/
|   |   |   +-- api.js           # Axios client with auth interceptor
|   |   +-- components/
|   |       +-- AuthPage.js       # Login / Register form
|   |       +-- Layout.js         # Main layout with sidebar
|   |       +-- Sidebar.js        # Session list, user info, logout
|   |       +-- ChatInterface.js  # Chat view, input, image upload
|   |       +-- MessageBubble.js  # Markdown + code block rendering
|   |       +-- EmptyState.js     # Landing page with subject cards
|   |       +-- SubjectPicker.js  # Subject selection dialog
|   |       +-- ImageUpload.js    # Image upload component
|   |       +-- ImageLightbox.js  # Full-size image viewer
|   |       +-- ui/              # Shadcn/UI components
|   +-- .env                 # REACT_APP_BACKEND_URL
|
+-- README.md
```

---

## Methodology

### 1. Authentication Flow

VisualAI uses **JWT (JSON Web Token)** for stateless authentication:

1. **Registration** -- User submits email + password. Password is hashed with bcrypt and stored in MongoDB. A JWT token is issued.
2. **Login** -- Credentials are verified against the stored hash. A JWT token (valid for 72 hours) is returned.
3. **Token Persistence** -- The frontend stores the token in `localStorage` and attaches it as a `Bearer` header to every API request via an Axios interceptor.
4. **Route Protection** -- React's `ProtectedRoute` component checks for a valid token before rendering the app. Unauthenticated users are redirected to `/login`.
5. **Data Isolation** -- All session queries are filtered by `user_id` extracted from the JWT, ensuring users only see their own data.

### 2. Subject-Specific Prompting

Each subject (DSA, DBMS) has a tailored system prompt that:
- Defines the AI's role and expertise area
- Enforces a **6-section response structure** for initial questions
- Switches to **conversational mode** for follow-up questions
- Includes domain-specific rules (e.g., "provide both Java and C code" for DSA, "use SQL examples" for DBMS)

### 3. Conversation Context Management

- The last **8 messages** from the conversation history are included as context in each API call
- The system detects whether a message is a **first question** (triggers structured format) or a **follow-up** (triggers natural conversation)
- Messages are labeled as "Student" and "Tutor" to reinforce the educational context

### 4. Image Analysis

- Images are uploaded as base64, stored in the session document, and passed to GPT-4o's vision capability
- The AI analyzes diagrams, code screenshots, handwritten problems, and ER diagrams
- Image context persists across the entire conversation session

### 5. Optimistic UI Updates

- When a user sends a message, it **immediately appears as a chat bubble** (optimistic update)
- The typing indicator shows below while the AI generates a response
- The input field clears instantly, allowing the user to read the conversation while waiting

---

## End-to-End Workflow

```
User opens app
    |
    v
[Login / Register Page]
    |  (JWT token issued & stored)
    v
[Main Dashboard - Empty State]
    |  User clicks "DSA" or "DBMS"
    v
[New Chat Session Created]
    |  (POST /api/sessions)
    v
[Chat Interface]
    |
    +-- User types a question
    |       |
    |       v
    |   [Message appears instantly in chat (optimistic)]
    |       |
    |       v
    |   [POST /api/sessions/:id/ask]
    |       |
    |       +-- Backend saves user message to MongoDB
    |       +-- Builds system prompt (structured vs conversational)
    |       +-- Sends to GPT-4o with conversation context
    |       +-- Saves AI response to MongoDB
    |       +-- Returns response to frontend
    |       |
    |       v
    |   [AI response renders with Markdown + syntax highlighting]
    |
    +-- User uploads an image (optional)
    |       |
    |       v
    |   [Image preview near input bar]
    |       |
    |       v
    |   [POST /api/sessions/:id/image] (base64 upload)
    |       |
    |       v
    |   [Image appears in chat after sending a message]
    |
    +-- User asks follow-up questions
    |       |
    |       v
    |   [AI responds conversationally, building on context]
    |
    +-- User switches/creates new sessions via Sidebar
    |
    +-- User logs out (token cleared, redirect to login)
```

---

## Testing & Validation

### Testing Strategy

The application was tested using a multi-layered approach:

| Layer | Method | Scope |
|---|---|---|
| **Backend Unit** | curl + pytest | Auth endpoints, session CRUD, input validation |
| **Backend Integration** | Automated test suite | Full auth flow, protected routes, user isolation |
| **Frontend E2E** | Playwright (automated) | Login, registration, chat flow, logout |
| **AI Response Quality** | Manual + automated | Structured format, follow-up detection, code rendering |
| **Regression** | Testing agent (24 tests) | Full regression after each feature addition |

### Test Cases Covered

**Authentication (15 backend tests):**
- Register with valid credentials (returns JWT + user)
- Register with duplicate email (409 Conflict)
- Register with short password (400 Bad Request)
- Login with valid credentials (returns JWT)
- Login with wrong password (401 Unauthorized)
- GET /api/auth/me with valid token (returns user)
- GET /api/auth/me with invalid token (401)
- Access protected endpoints without auth (401)
- Sessions are scoped to authenticated user only

**Frontend (9 E2E tests):**
- Login page renders correctly
- Switch between login/register modes
- Successful registration redirects to app
- Successful login redirects to app
- Logout clears session and redirects to login
- Unauthenticated access redirects to /login
- Chat interface loads after auth
- Messages render with proper formatting
- Code blocks render with syntax highlighting

### Validation Results

All **24 tests passed** across backend and frontend test suites. Key validations:
- User data isolation confirmed (User A cannot see User B's sessions)
- JWT expiry and invalid token handling verified
- Optimistic UI updates confirmed (message appears before AI responds)
- Code block rendering with copy functionality verified

---

## Setup & Deployment

### Prerequisites

- Node.js 18+
- Python 3.10+
- MongoDB instance
- OpenAI API key (or Emergent LLM Key)

### Local Development Setup

**1. Clone the repository**

```bash
git clone <repository-url>
cd app
```

**2. Backend Setup**

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env with your values:
#   MONGO_URL=mongodb://localhost:27017
#   DB_NAME=visualai
#   CORS_ORIGINS=*
#   OpenAI_LLM_KEY=your-key-here
#   JWT_SECRET_KEY=your-secret-key
#   JWT_ALGORITHM=HS256
#   JWT_EXPIRY_HOURS=72

# Run the server
uvicorn server:app --host 0.0.0.0 --port 8001 --reload
```

**3. Frontend Setup**

```bash
cd frontend

# Install dependencies
yarn install

# Configure environment
cp .env.example .env
# Edit .env:
#   REACT_APP_BACKEND_URL=http://localhost:8001

# Start development server
yarn start
```

**4. Access the app**

Open `http://localhost:3000` in your browser.


### Environment Variables

| Variable | Location | Description |
|---|---|---|
| `MONGO_URL` | backend/.env | MongoDB connection string |
| `DB_NAME` | backend/.env | Database name |
| `JWT_SECRET_KEY` | backend/.env | Secret for signing JWT tokens |
| `JWT_ALGORITHM` | backend/.env | JWT signing algorithm (HS256) |
| `JWT_EXPIRY_HOURS` | backend/.env | Token validity period in hours |
| `CORS_ORIGINS` | backend/.env | Allowed CORS origins |
| `EMERGENT_LLM_KEY` | backend/.env | LLM key for GPT-4o chat/quiz + Whisper transcription |
| `REACT_APP_BACKEND_URL` | frontend/.env | Backend API base URL |

---

## API Reference

### Authentication

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Register new user (sets httpOnly cookie) | No |
| POST | `/api/auth/login` | Login (sets httpOnly cookie, returns token) | No |
| POST | `/api/auth/logout` | Logout, clear auth cookie | Yes |
| GET | `/api/auth/me` | Get current user info | Yes |

### Sessions

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/sessions` | List user's sessions | Yes |
| POST | `/api/sessions` | Create new session | Yes |
| GET | `/api/sessions/:id` | Get session with messages | Yes |
| DELETE | `/api/sessions/:id` | Delete a session | Yes |
| PATCH | `/api/sessions/:id/subject` | Update session subject | Yes |

### Chat, Image & Voice

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/ask` | Send a question, get AI response | Yes |
| POST | `/api/sessions/:id/image` | Upload image to session | Yes |
| POST | `/api/transcribe` | Transcribe voice audio to text (Whisper) | Yes |

### Quiz & Progress

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/quiz` | Generate a 5-question MCQ quiz from the session | Yes |
| GET | `/api/sessions/:id/quiz` | Get the cached quiz for a session | Yes |
| POST | `/api/quiz-attempts` | Record a quiz attempt (score/total) | Yes |
| GET | `/api/quiz-attempts` | List attempts + stats (average, best, per-subject weakest-first) | Yes |

### Sharing

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/share` | Create/get a public share link id | Yes |
| GET | `/api/shared/:share_id` | View a shared session (read-only) | No |

### Other

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/subjects` | List available subjects | No |

---



T | `/api/sessions` | Create new session | Yes |
| GET | `/api/sessions/:id` | Get session with messages | Yes |
| DELETE | `/api/sessions/:id` | Delete a session | Yes |
| PATCH | `/api/sessions/:id/subject` | Update session subject | Yes |

### Chat, Image & Voice

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/ask` | Send a question, get AI response | Yes |
| POST | `/api/sessions/:id/image` | Upload image to session | Yes |
| POST | `/api/transcribe` | Transcribe voice audio to text (Whisper) | Yes |

### Quiz & Progress

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/quiz` | Generate a 5-question MCQ quiz from the session | Yes |
| GET | `/api/sessions/:id/quiz` | Get the cached quiz for a session | Yes |
| POST | `/api/quiz-attempts` | Record a quiz attempt (score/total) | Yes |
| GET | `/api/quiz-attempts` | List attempts + stats (average, best, per-subject weakest-first) | Yes |

### Sharing

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| POST | `/api/sessions/:id/share` | Create/get a public share link id | Yes |
| GET | `/api/shared/:share_id` | View a shared session (read-only) | No |

### Other

| Method | Endpoint | Description | Auth |
|---|---|---|---|
| GET | `/api/subjects` | List available subjects | No |

---



