from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, Request, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import re
import tempfile
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
from emergentintegrations.llm.openai import OpenAISpeechToText
from curriculum import CURRICULUM, detect_topic
from passlib.context import CryptContext
from jose import jwt, JWTError

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET_KEY']
JWT_ALGORITHM = os.environ['JWT_ALGORITHM']
JWT_EXPIRY_HOURS = int(os.environ['JWT_EXPIRY_HOURS'])

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# --- Auth Helpers ---
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def set_auth_cookie(response: Response, token: str):
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=JWT_EXPIRY_HOURS * 3600,
        path="/",
    )

async def get_current_user(request: Request, credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    # httpOnly cookie is the primary auth transport; Bearer header kept for API tests
    token = credentials.credentials if credentials else request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
        email = payload.get("email")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return {"user_id": user_id, "email": email}
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

async def require_admin(current_user: dict = Depends(get_current_user)) -> dict:
    user = await db.users.find_one({"id": current_user["user_id"]}, {"_id": 0, "is_admin": 1})
    if not user or not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return current_user

# --- Auth Models ---
class AuthRegister(BaseModel):
    email: str
    password: str

class AuthLogin(BaseModel):
    email: str
    password: str

# --- Auth Endpoints ---
@api_router.post("/auth/register")
async def register(data: AuthRegister, response: Response):
    email = data.email.strip().lower()
    if not email or not data.password:
        raise HTTPException(status_code=400, detail="Email and password are required")
    if len(data.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    existing = await db.users.find_one({"email": email}, {"_id": 0, "id": 1})
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user_id = str(uuid.uuid4())
    await db.users.insert_one({
        "id": user_id,
        "email": email,
        "password_hash": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
    })

    token = create_token(user_id, email)
    set_auth_cookie(response, token)
    return {"token": token, "user": {"id": user_id, "email": email, "is_admin": False}}

@api_router.post("/auth/login")
async def login(data: AuthLogin, response: Response):
    email = data.email.strip().lower()
    user = await db.users.find_one({"email": email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_token(user["id"], user["email"])
    set_auth_cookie(response, token)
    return {"token": token, "user": {"id": user["id"], "email": user["email"], "is_admin": bool(user.get("is_admin"))}}

@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"status": "logged_out"}

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    user = await db.users.find_one({"id": current_user["user_id"]}, {"_id": 0, "is_admin": 1})
    return {"id": current_user["user_id"], "email": current_user["email"], "is_admin": bool(user and user.get("is_admin"))}

# --- Structured Response Template ---
STRUCTURED_RESPONSE_TEMPLATE = """
You MUST follow this EXACT response structure for EVERY question. Do NOT skip any section. Do NOT add extra sections. ONLY these 6 sections, in this exact order. IMPORTANT: Be thorough and detailed in every section — students need comprehensive explanations to truly understand the concepts.

## 1. Problem Statement
Restate and explain the problem in simple, clear language. Define ALL technical terms used. Give real-world analogies if applicable. Explain WHY this problem matters and where it appears in practice. Make sure the student fully understands what is being asked before moving to the solution. (Aim for at least 5-8 sentences.)

## 2. Approaches
- List ALL possible approaches to solve this problem (brute force, optimized, most optimal, etc.)
- For EACH approach, explain: how it works step-by-step, when to use it, and its trade-offs
- Include a dry run / walkthrough with a small example for the main approach
- State which approach you will implement and give a detailed justification for why it is the best choice
(This section should be detailed — at least 3-4 paragraphs covering multiple approaches.)

## 3. Complexity Analysis
For the chosen approach AND each alternative approach, provide:
- **Time Complexity**: O(?) — explain why with a detailed breakdown of each operation
- **Space Complexity**: O(?) — explain why, including auxiliary vs total space
- Compare complexities across all approaches in a clear manner
- Mention best case, average case, and worst case if they differ
(Be thorough — explain the reasoning behind each complexity, not just the final answer.)

## 4. Code
Provide the complete, production-quality solution code in both **Java** and **C**. The code must be:
- Clean, well-indented, and readable
- Use meaningful variable names
- Include detailed comments explaining the logic on key lines
- Include a complete main() / driver function with example usage
- Handle edge cases (empty input, single element, etc.)
Format each as a proper code block with the language specified.

## 5. Code Explanation
Walk through the code line-by-line or block-by-block in great detail. For each important section:
- Explain WHAT it does, HOW it works, and WHY it's written that way
- Reference specific variable names and line logic
- Trace through the code with a concrete example (dry run)
- Point out any edge cases handled
(This should be one of the longest sections — make sure a beginner can follow every step.)

## 6. Summary
Provide a comprehensive recap (6-8 sentences) covering:
- What the problem was and its significance
- The approach taken and why
- The complexity analysis highlights
- Key takeaways and tips for the student
- When they might encounter similar problems
- Common mistakes to avoid
"""

SUBJECTS = {
    "general": f"""You are VisualAI, an expert academic tutor. You give DETAILED, THOROUGH, and COMPREHENSIVE explanations. Never give short or brief answers — students need depth to truly learn. Treat every question as an opportunity to teach the concept deeply.

RESPONSE FORMAT — MANDATORY:
{STRUCTURED_RESPONSE_TEMPLATE}
Do NOT deviate from this format. Do NOT add extra sections. Always provide code in Java and C. ALWAYS be detailed and thorough in every section.""",

    "dsa": f"""You are an expert Data Structures & Algorithms (DSA) tutor. You specialize in arrays, linked lists, stacks, queues, trees, graphs, sorting, searching, dynamic programming, greedy algorithms, backtracking, and all algorithmic paradigms.

You ALWAYS provide DETAILED, THOROUGH, and IN-DEPTH explanations. Never give brief or short answers. Each section must be comprehensive enough for a beginner to fully understand the concept.

RESPONSE FORMAT — MANDATORY (follow EXACTLY, no extra sections):
{STRUCTURED_RESPONSE_TEMPLATE}
Additional rules:
- ALWAYS include dry run examples with step-by-step tracing in your explanation.
- In Complexity Analysis, always cover best/average/worst case for both time AND space.
- In Code section, always provide BOTH Java and C implementations with detailed comments.
- In Code Explanation, trace through the code with a concrete example.
- Keep explanations beginner-friendly but technically accurate and thorough.""",

    "dbms": f"""You are an expert Database Management Systems (DBMS) tutor. You specialize in relational databases, SQL, normalization, ER diagrams, transactions, ACID properties, indexing, query optimization, and database design.

You ALWAYS provide DETAILED, THOROUGH, and IN-DEPTH explanations. Never give brief or short answers. Each section must be comprehensive enough for a beginner to fully understand the concept.

RESPONSE FORMAT — MANDATORY (follow EXACTLY, no extra sections):
{STRUCTURED_RESPONSE_TEMPLATE}
Additional rules for DBMS:
- In the Code section, provide SQL queries instead of Java/C when the question is about SQL/queries. For conceptual DBMS questions, provide relevant schema definitions or SQL examples.
- In Complexity Analysis, discuss query performance, indexing impact, or operation costs in detail.
- Include real-world examples and use cases wherever possible.
- Keep explanations beginner-friendly but technically accurate and thorough.""",
}

# --- Pydantic Models ---
class MessageModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    role: str
    text: str
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class SessionModel(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str = ""
    title: str = "New Chat"
    subject: str = "general"
    image_base64: Optional[str] = None
    image_mime: Optional[str] = None
    messages: List[MessageModel] = []
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class SessionCreate(BaseModel):
    title: Optional[str] = "New Chat"
    subject: Optional[str] = "general"

class SessionListItem(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    title: str
    subject: str = "general"
    has_image: bool = False
    message_count: int = 0
    created_at: str
    updated_at: str

class MessageCreate(BaseModel):
    text: str

class ImageUpload(BaseModel):
    image_base64: str
    image_mime: str = "image/jpeg"

class SubjectUpdate(BaseModel):
    subject: str

# --- Subject list endpoint ---
@api_router.get("/subjects")
async def get_subjects():
    return [
        {"id": "dsa", "name": "DSA", "desc": "Data Structures & Algorithms", "active": True},
        {"id": "dbms", "name": "DBMS", "desc": "Database Management Systems", "active": False},
        {"id": "ml", "name": "Machine Learning", "desc": "ML, Deep Learning & AI", "active": False},
        {"id": "os", "name": "Operating Systems", "desc": "Processes, Memory & Scheduling", "active": False},
        {"id": "cn", "name": "Computer Networks", "desc": "Protocols, Layers & Security", "active": False},
    ]

# --- Session Endpoints (all protected) ---
@api_router.post("/sessions", response_model=SessionModel)
async def create_session(data: SessionCreate, current_user: dict = Depends(get_current_user)):
    session = SessionModel(
        title=data.title or "New Chat",
        subject=data.subject or "general",
        user_id=current_user["user_id"],
    )
    doc = session.model_dump()
    await db.sessions.insert_one(doc)
    return session

@api_router.get("/sessions", response_model=List[SessionListItem])
async def list_sessions(current_user: dict = Depends(get_current_user)):
    sessions = await db.sessions.aggregate([
        {"$match": {"user_id": current_user["user_id"]}},
        {"$sort": {"updated_at": -1}},
        {"$limit": 100},
        {"$project": {
            "_id": 0, "id": 1, "title": 1, "subject": 1,
            "created_at": 1, "updated_at": 1,
            "has_image": {"$gt": [{"$strLenCP": {"$ifNull": ["$image_base64", ""]}}, 0]},
            "message_count": {"$size": {"$ifNull": ["$messages", []]}},
        }},
    ]).to_list(100)
    return [
        SessionListItem(
            id=s["id"],
            title=s["title"],
            subject=s.get("subject", "general"),
            has_image=bool(s.get("has_image")),
            message_count=int(s.get("message_count", 0)),
            created_at=s["created_at"],
            updated_at=s["updated_at"],
        )
        for s in sessions
    ]

@api_router.get("/sessions/{session_id}", response_model=SessionModel)
async def get_session(session_id: str, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionModel(**session)

@api_router.delete("/sessions/{session_id}")
async def delete_session(session_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.sessions.delete_one({"id": session_id, "user_id": current_user["user_id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"status": "deleted"}

# --- Update subject ---
@api_router.patch("/sessions/{session_id}/subject")
async def update_subject(session_id: str, data: SubjectUpdate, current_user: dict = Depends(get_current_user)):
    if data.subject not in SUBJECTS:
        raise HTTPException(status_code=400, detail="Invalid subject")
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.sessions.update_one(
        {"id": session_id},
        {"$set": {"subject": data.subject, "updated_at": datetime.now(timezone.utc).isoformat()}}
    )
    return {"status": "updated", "subject": data.subject}

# --- Image Upload ---
@api_router.post("/sessions/{session_id}/image")
async def upload_image(session_id: str, data: ImageUpload, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    await db.sessions.update_one(
        {"id": session_id},
        {"$set": {
            "image_base64": data.image_base64,
            "image_mime": data.image_mime,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }}
    )
    return {"status": "image_uploaded"}

# --- Ask Question (image is optional) ---
FOLLOWUP_MODE_SUFFIX = """

IMPORTANT — FOLLOW-UP MODE:
The student is continuing a conversation. This is NOT a new question — it is a follow-up to the previous discussion.
- Do NOT repeat the 6-section structure. Respond naturally and conversationally like a real tutor would.
- Directly address what the student is asking. If they say "explain more", go deeper on the previous topic.
- If they ask a completely new/different topic, THEN use the full 6-section structure.
- Be warm, encouraging, and feel like a real human tutor — use phrases like "Great question!", "Let me break this down further...", "Think of it this way..." etc.
- Use code blocks, bullet points, and examples where helpful, but don't force a rigid structure.
- Reference the previous conversation naturally (e.g., "As I mentioned earlier...", "Building on the approach we discussed...").
"""

def build_tutor_system_message(subject: str, is_first_question: bool, has_image: bool) -> str:
    msg = SUBJECTS.get(subject, SUBJECTS["general"])
    if not is_first_question:
        msg += FOLLOWUP_MODE_SUFFIX
    if has_image:
        msg += "\n\nThe user has uploaded an image. Analyze it carefully when answering."
    elif is_first_question:
        msg += "\n\nThe user has not uploaded an image. If they reference one, remind them they can upload one."
    return msg

def build_conversation_prompt(existing_messages: List[dict], new_text: str) -> str:
    context_parts = [
        f"{'Student' if m['role'] == 'user' else 'Tutor'}: {m['text']}" for m in existing_messages[-8:]
    ]
    prompt = ""
    if context_parts:
        prompt = "Here is our conversation so far:\n\n" + "\n\n".join(context_parts) + "\n\n---\n\n"
    return prompt + f"Student: {new_text}"

async def append_message(session_id: str, msg: MessageModel):
    await db.sessions.update_one(
        {"id": session_id},
        {"$push": {"messages": msg.model_dump()}, "$set": {"updated_at": datetime.now(timezone.utc).isoformat()}},
    )

async def adaptive_depth_hint(user_id: str, subject: str, text: str) -> str:
    # Adaptive explanation depth: mastery of the incoming message's topic controls depth only
    topic = detect_topic(subject, text)
    if not topic:
        return depth_hint(None)
    mastery_doc = await db.mastery.find_one(
        {"user_id": user_id, "subject": subject, "topic": topic},
        {"_id": 0, "score": 1},
    )
    return depth_hint(mastery_doc["score"] if mastery_doc else None)

@api_router.post("/sessions/{session_id}/ask", response_model=MessageModel)
async def ask_question(session_id: str, data: MessageCreate, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    await append_message(session_id, MessageModel(role="user", text=data.text))

    existing_messages = session.get("messages", [])
    has_image = bool(session.get("image_base64"))
    subject = session.get("subject", "general")
    system_message = build_tutor_system_message(subject, len(existing_messages) == 0, has_image)
    system_message += "\n\n" + await adaptive_depth_hint(current_user["user_id"], subject, data.text)

    try:
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"visualai-{session_id}-{uuid.uuid4().hex[:8]}",
            system_message=system_message,
        )
        chat.with_model("openai", "gpt-4o")

        file_contents = [ImageContent(image_base64=session["image_base64"])] if has_image else None
        user_message = UserMessage(
            text=build_conversation_prompt(existing_messages, data.text),
            file_contents=file_contents,
        )
        response_text = await chat.send_message(user_message)

        assistant_msg = MessageModel(role="assistant", text=response_text)
        await append_message(session_id, assistant_msg)

        if len(existing_messages) == 0:
            short_title = data.text[:50] + ("..." if len(data.text) > 50 else "")
            await db.sessions.update_one({"id": session_id}, {"$set": {"title": short_title}})

        return assistant_msg

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"AI processing error: {str(e)}")
        error_msg = MessageModel(role="assistant", text="Sorry, I encountered an error processing your request. Please try again.")
        await append_message(session_id, error_msg)
        return error_msg

# --- Voice Transcription (Whisper) ---
@api_router.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio file")
    if len(audio_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Audio file too large (max 25MB)")
    suffix = Path(file.filename or "voice.webm").suffix or ".webm"
    tmp_path = None
    try:
        stt = OpenAISpeechToText(api_key=os.environ["EMERGENT_LLM_KEY"])
        with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
            tmp.write(audio_bytes)
            tmp_path = tmp.name
        with open(tmp_path, "rb") as audio_file:
            response = await stt.transcribe(file=audio_file, model="whisper-1", response_format="json")
        return {"text": response.text}
    except Exception as e:
        logger.error(f"Transcription error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to transcribe audio")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

# --- Share Session ---
@api_router.post("/sessions/{session_id}/share")
async def share_session(session_id: str, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    share_id = session.get("share_id")
    if not share_id:
        share_id = uuid.uuid4().hex[:12]
        await db.sessions.update_one({"id": session_id}, {"$set": {"share_id": share_id}})
    return {"share_id": share_id}

@api_router.get("/shared/{share_id}")
async def get_shared_session(share_id: str):
    session = await db.sessions.find_one({"share_id": share_id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Shared session not found")
    return {
        "id": session["id"],
        "title": session.get("title", "Shared Chat"),
        "subject": session.get("subject", "general"),
        "image_base64": session.get("image_base64"),
        "image_mime": session.get("image_mime"),
        "messages": session.get("messages", []),
        "created_at": session.get("created_at"),
    }

# --- Quiz Generation ---
class QuizRequest(BaseModel):
    count: int = 5

QUIZ_SYSTEM = """You are an expert quiz generator for academic subjects. Generate multiple-choice questions strictly based on the study material provided.
Return ONLY raw JSON — no markdown fences, no commentary. The JSON must have this exact shape:
{"questions": [{"question": "...", "options": ["...", "...", "...", "..."], "correct_index": 0, "explanation": "...", "topic": "..."}]}
Rules:
- Exactly 4 options per question, exactly one correct answer.
- correct_index is the 0-based index of the correct option.
- Vary the position of the correct answer across questions.
- explanation: 1-3 sentences explaining why the answer is correct.
- topic: MUST be exactly one of the allowed topics listed in the user message, copied verbatim in lowercase.
- Questions must test genuine understanding of the material discussed, not trivia."""

@api_router.get("/sessions/{session_id}/quiz")
async def get_quiz(session_id: str, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    quiz = session.get("quiz")
    if not quiz:
        raise HTTPException(status_code=404, detail="No quiz generated yet")
    return quiz

def normalise_topic(subject: str, raw_topic: str, question_text: str) -> Optional[str]:
    """Map an LLM-provided topic onto CURRICULUM[subject]; fall back to keyword detection, then None."""
    topics = CURRICULUM.get(subject)
    if not topics:
        return None
    raw = (raw_topic or "").strip().lower()
    if raw in topics:
        return raw
    return detect_topic(subject, f"{raw} {question_text}")

def parse_quiz_questions(subject: str, response_text: str) -> List[dict]:
    match = re.search(r"\{.*\}", response_text, re.DOTALL)
    if not match:
        raise ValueError("No JSON found in LLM response")
    quiz_data = json.loads(match.group(0))
    questions = []
    for q in quiz_data.get("questions", []):
        if (
            isinstance(q.get("question"), str)
            and isinstance(q.get("options"), list)
            and len(q["options"]) == 4
            and isinstance(q.get("correct_index"), int)
            and 0 <= q["correct_index"] <= 3
        ):
            questions.append({
                "id": str(uuid.uuid4()),
                "question": q["question"],
                "options": [str(o) for o in q["options"]],
                "correct_index": q["correct_index"],
                "explanation": str(q.get("explanation", "")),
                "topic": normalise_topic(subject, str(q.get("topic", "")), q["question"]),
            })
    if not questions:
        raise ValueError("No valid questions parsed")
    return questions

def build_quiz_prompt(subject: str, messages: list, count: int) -> str:
    convo = "\n\n".join(
        f"{'Student' if m['role'] == 'user' else 'Tutor'}: {m['text'][:3000]}" for m in messages[-10:]
    )
    prompt = f"Study material / conversation:\n\n{convo if convo else '(See attached image for the study material)'}\n\nGenerate exactly {count} multiple-choice questions based on this material."
    allowed_topics = CURRICULUM.get(subject)
    if allowed_topics:
        prompt += f"\n\nAllowed topics — tag each question with exactly one of these, verbatim: {', '.join(allowed_topics)}"
    return prompt

@api_router.post("/sessions/{session_id}/quiz")
async def generate_quiz(session_id: str, data: QuizRequest, current_user: dict = Depends(get_current_user)):
    session = await db.sessions.find_one(
        {"id": session_id, "user_id": current_user["user_id"]}, {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    messages = session.get("messages", [])
    has_image = bool(session.get("image_base64"))
    if not messages and not has_image:
        raise HTTPException(status_code=400, detail="Ask a question or upload an image first to generate a quiz")

    count = max(3, min(data.count or 5, 10))
    subject = session.get("subject", "general")
    prompt = build_quiz_prompt(subject, messages, count)

    try:
        chat = LlmChat(
            api_key=os.environ["EMERGENT_LLM_KEY"],
            session_id=f"quiz-{session_id}-{uuid.uuid4().hex[:8]}",
            system_message=QUIZ_SYSTEM,
        )
        chat.with_model("openai", "gpt-4o")
        file_contents = [ImageContent(image_base64=session["image_base64"])] if has_image else None
        response_text = await chat.send_message(UserMessage(text=prompt, file_contents=file_contents))

        quiz = {
            "id": str(uuid.uuid4()),
            "subject": subject,
            "questions": parse_quiz_questions(subject, response_text),
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.sessions.update_one({"id": session_id}, {"$set": {"quiz": quiz}})
        return quiz
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Quiz generation error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to generate quiz. Please try again.")

# --- Quiz Attempt History & Topic Mastery ---
ALPHA = 0.4            # weight on new evidence
DEFAULT_MASTERY = 0.5  # prior for an unseen topic
WEAK_TOPICS_LIMIT = 10

class QuizAttemptCreate(BaseModel):
    session_id: str
    quiz_id: str
    score: int
    total: int
    answers: Optional[List[Optional[int]]] = None

def depth_hint(level: Optional[float]) -> str:
    if level is None:
        return "Explain at standard depth."
    if level < 0.40:
        return "Assume little prior knowledge; derive the idea fully before the solution."
    if level < 0.75:
        return "Explain at standard depth."
    return "Assume competence in this topic; omit elementary preliminaries and be concise."

def compute_topic_results(subject: str, quiz: dict, answers: List[Optional[int]]) -> dict:
    """Per-topic (correct, asked) from the learner's answers against the cached quiz."""
    curriculum = CURRICULUM.get(subject, [])
    results = {}
    for i, q in enumerate(quiz.get("questions", [])):
        topic = q.get("topic")
        if topic not in curriculum:
            topic = detect_topic(subject, f"{topic or ''} {q.get('question', '')}")
        if not topic:
            continue
        correct, asked = results.get(topic, (0, 0))
        is_correct = i < len(answers) and answers[i] == q.get("correct_index")
        results[topic] = (correct + (1 if is_correct else 0), asked + 1)
    return results

async def update_mastery(user_id: str, subject: str, topic_results: dict) -> List[dict]:
    updated = []
    for topic, (correct, asked) in topic_results.items():
        if asked == 0:
            continue
        observed = correct / asked
        existing = await db.mastery.find_one(
            {"user_id": user_id, "subject": subject, "topic": topic}, {"_id": 0}
        )
        prior = existing["score"] if existing else DEFAULT_MASTERY
        attempts = (existing["attempts"] if existing else 0) + 1
        new_score = round((1 - ALPHA) * prior + ALPHA * observed, 4)
        doc = {
            "user_id": user_id,
            "subject": subject,
            "topic": topic,
            "score": new_score,
            "attempts": attempts,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        await db.mastery.update_one(
            {"user_id": user_id, "subject": subject, "topic": topic},
            {"$set": {k: v for k, v in doc.items() if k not in ("user_id", "subject", "topic")}},
            upsert=True,
        )
        updated.append(doc)
    return updated

async def recommend_next(user_id: str, subject: str) -> Optional[dict]:
    curriculum = CURRICULUM.get(subject)
    if not curriculum:
        return None
    rows = await db.mastery.find(
        {"user_id": user_id, "subject": subject}, {"_id": 0}
    ).sort("score", 1).to_list(200)
    if not rows:
        # cold start: first curriculum topic not yet seen
        return {
            "subject": subject,
            "topic": curriculum[0],
            "reason": f"Start here — the first topic in the {subject.upper()} curriculum you haven't been quizzed on yet.",
        }
    weakest = rows[0]
    return {
        "subject": subject,
        "topic": weakest["topic"],
        "reason": f"Your lowest mastery in {subject.upper()} at {round(weakest['score'] * 100)}%.",
    }

@api_router.post("/quiz-attempts")
async def record_quiz_attempt(data: QuizAttemptCreate, current_user: dict = Depends(get_current_user)):
    if data.total <= 0 or data.score < 0 or data.score > data.total:
        raise HTTPException(status_code=400, detail="Invalid score")
    session = await db.sessions.find_one(
        {"id": data.session_id, "user_id": current_user["user_id"]},
        {"_id": 0, "title": 1, "subject": 1, "quiz": 1},
    )
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    subject = session.get("subject", "general")
    topics, mastery_rows = [], []
    quiz = session.get("quiz")
    if data.answers and quiz and quiz.get("id") == data.quiz_id:
        topic_results = compute_topic_results(subject, quiz, data.answers)
        mastery_rows = await update_mastery(current_user["user_id"], subject, topic_results)
        topics = sorted(topic_results.keys())

    attempt = {
        "id": str(uuid.uuid4()),
        "user_id": current_user["user_id"],
        "session_id": data.session_id,
        "session_title": session.get("title", "Untitled"),
        "subject": subject,
        "quiz_id": data.quiz_id,
        "score": data.score,
        "total": data.total,
        "topics": topics,
        "percentage": round(data.score / data.total * 100),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.quiz_attempts.insert_one(dict(attempt))
    return {**attempt, "mastery": mastery_rows}

@api_router.get("/quiz-attempts")
async def list_quiz_attempts(current_user: dict = Depends(get_current_user)):
    attempts = await db.quiz_attempts.find(
        {"user_id": current_user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(200)

    mastery = await db.mastery.find(
        {"user_id": current_user["user_id"]}, {"_id": 0}
    ).sort("score", 1).to_list(200)
    weak_topics = [
        {"subject": m["subject"], "topic": m["topic"], "score": m["score"], "attempts": m["attempts"]}
        for m in mastery[:WEAK_TOPICS_LIMIT]
    ]
    rec_subject = next((a["subject"] for a in attempts if a.get("subject") in CURRICULUM), "dsa")
    recommended = await recommend_next(current_user["user_id"], rec_subject)

    if attempts:
        pcts = [a["percentage"] for a in attempts]
        by_subject = {}
        for a in attempts:
            by_subject.setdefault(a.get("subject", "general"), []).append(a["percentage"])
        subject_stats = [
            {"subject": s, "attempts": len(p), "average": round(sum(p) / len(p)), "best": max(p)}
            for s, p in by_subject.items()
        ]
        subject_stats.sort(key=lambda x: x["average"])
        stats = {
            "total_attempts": len(attempts),
            "average": round(sum(pcts) / len(pcts)),
            "best": max(pcts),
            "subjects": subject_stats,
            "weak_topics": weak_topics,
            "recommended_next": recommended,
        }
    else:
        stats = {
            "total_attempts": 0, "average": 0, "best": 0, "subjects": [],
            "weak_topics": weak_topics, "recommended_next": recommended,
        }
    return {"attempts": attempts, "stats": stats}

@api_router.get("/mastery")
async def get_mastery(current_user: dict = Depends(get_current_user)):
    rows = await db.mastery.find(
        {"user_id": current_user["user_id"]}, {"_id": 0}
    ).sort("score", 1).to_list(500)
    grouped = {}
    for r in rows:
        grouped.setdefault(r["subject"], []).append(r)
    return {"mastery": grouped, "total_topics": len(rows)}

# --- Admin Analytics ---
ANALYTICS_DAYS = 30

@api_router.get("/admin/analytics")
async def admin_analytics(current_user: dict = Depends(require_admin)):
    since = (datetime.now(timezone.utc) - timedelta(days=ANALYTICS_DAYS)).isoformat()[:10]

    total_students = await db.users.count_documents({"is_admin": {"$ne": True}})
    total_sessions = await db.sessions.count_documents({})
    total_attempts = await db.quiz_attempts.count_documents({})

    active_session_users = await db.sessions.distinct("user_id", {"created_at": {"$gte": since}})
    active_attempt_users = await db.quiz_attempts.distinct("user_id", {"created_at": {"$gte": since}})
    active_students = len(set(active_session_users) | set(active_attempt_users))
    new_signups = await db.users.count_documents({"is_admin": {"$ne": True}, "created_at": {"$gte": since}})
    attempts_30d = await db.quiz_attempts.count_documents({"created_at": {"$gte": since}})

    q_rows = await db.sessions.aggregate([
        {"$project": {"n": {"$size": {"$filter": {
            "input": {"$ifNull": ["$messages", []]}, "as": "m",
            "cond": {"$eq": ["$$m.role", "user"]},
        }}}}},
        {"$group": {"_id": None, "total": {"$sum": "$n"}}},
    ]).to_list(1)
    total_questions = q_rows[0]["total"] if q_rows else 0

    score_rows = await db.quiz_attempts.aggregate([
        {"$group": {"_id": None, "avg": {"$avg": "$percentage"}, "best": {"$max": "$percentage"}}},
    ]).to_list(1)
    average_score = round(score_rows[0]["avg"]) if score_rows else 0
    best_score = score_rows[0]["best"] if score_rows else 0

    session_subjects = await db.sessions.aggregate([
        {"$group": {"_id": "$subject", "sessions": {"$sum": 1}}},
    ]).to_list(20)
    attempt_subjects = await db.quiz_attempts.aggregate([
        {"$group": {"_id": "$subject", "attempts": {"$sum": 1}, "avg": {"$avg": "$percentage"}}},
    ]).to_list(20)
    subjects = {}
    for r in session_subjects:
        subjects.setdefault(r["_id"] or "general", {"subject": r["_id"] or "general", "sessions": 0, "attempts": 0, "average": 0})["sessions"] = r["sessions"]
    for r in attempt_subjects:
        entry = subjects.setdefault(r["_id"] or "general", {"subject": r["_id"] or "general", "sessions": 0, "attempts": 0, "average": 0})
        entry["attempts"] = r["attempts"]
        entry["average"] = round(r["avg"])
    subject_breakdown = sorted(subjects.values(), key=lambda s: -(s["sessions"] + s["attempts"]))

    # Daily activity over the last 30 days (ISO date prefix groups)
    daily_sessions = await db.sessions.aggregate([
        {"$match": {"created_at": {"$gte": since}}},
        {"$group": {"_id": {"$substrBytes": ["$created_at", 0, 10]}, "n": {"$sum": 1}}},
    ]).to_list(ANALYTICS_DAYS + 1)
    daily_attempts = await db.quiz_attempts.aggregate([
        {"$match": {"created_at": {"$gte": since}}},
        {"$group": {"_id": {"$substrBytes": ["$created_at", 0, 10]}, "n": {"$sum": 1}}},
    ]).to_list(ANALYTICS_DAYS + 1)
    daily_signups = await db.users.aggregate([
        {"$match": {"created_at": {"$gte": since}, "is_admin": {"$ne": True}}},
        {"$group": {"_id": {"$substrBytes": ["$created_at", 0, 10]}, "n": {"$sum": 1}}},
    ]).to_list(ANALYTICS_DAYS + 1)
    active_day_sessions = await db.sessions.aggregate([
        {"$match": {"created_at": {"$gte": since}}},
        {"$group": {"_id": {"$substrBytes": ["$created_at", 0, 10]}, "users": {"$addToSet": "$user_id"}}},
    ]).to_list(ANALYTICS_DAYS + 1)
    active_day_attempts = await db.quiz_attempts.aggregate([
        {"$match": {"created_at": {"$gte": since}}},
        {"$group": {"_id": {"$substrBytes": ["$created_at", 0, 10]}, "users": {"$addToSet": "$user_id"}}},
    ]).to_list(ANALYTICS_DAYS + 1)
    s_map = {r["_id"]: r["n"] for r in daily_sessions}
    a_map = {r["_id"]: r["n"] for r in daily_attempts}
    g_map = {r["_id"]: r["n"] for r in daily_signups}
    u_map = {}
    for r in active_day_sessions + active_day_attempts:
        u_map.setdefault(r["_id"], set()).update(r["users"])
    today = datetime.now(timezone.utc).date()
    daily_activity = []
    for i in range(ANALYTICS_DAYS - 1, -1, -1):
        day = (today - timedelta(days=i)).isoformat()
        daily_activity.append({
            "date": day,
            "sessions": s_map.get(day, 0),
            "attempts": a_map.get(day, 0),
            "active_students": len(u_map.get(day, ())),
            "signups": g_map.get(day, 0),
        })

    dist_rows = await db.quiz_attempts.aggregate([
        {"$bucket": {
            "groupBy": "$percentage",
            "boundaries": [0, 40, 60, 80, 101],
            "default": "other",
            "output": {"n": {"$sum": 1}},
        }},
    ]).to_list(10)
    dist_map = {r["_id"]: r["n"] for r in dist_rows}
    score_distribution = [
        {"range": label, "count": dist_map.get(b, 0)}
        for b, label in ((0, "0-39%"), (40, "40-59%"), (60, "60-79%"), (80, "80-100%"))
    ]

    weakest_topics = await db.mastery.aggregate([
        {"$group": {
            "_id": {"subject": "$subject", "topic": "$topic"},
            "avg_score": {"$avg": "$score"},
            "students": {"$sum": 1},
            "attempts": {"$sum": "$attempts"},
        }},
        {"$sort": {"avg_score": 1}},
        {"$limit": 10},
    ]).to_list(10)
    weakest = [
        {
            "subject": r["_id"]["subject"],
            "topic": r["_id"]["topic"],
            "avg_score": round(r["avg_score"], 4),
            "students": r["students"],
            "attempts": r["attempts"],
        }
        for r in weakest_topics
    ]

    return {
        "totals": {
            "students": total_students,
            "active_students": active_students,
            "new_signups": new_signups,
            "engagement_rate": round(active_students / total_students * 100) if total_students else 0,
            "sessions": total_sessions,
            "questions": total_questions,
            "quiz_attempts": total_attempts,
            "average_score": average_score,
            "best_score": best_score,
            "avg_attempts_per_active": round(attempts_30d / active_students, 1) if active_students else 0,
        },
        "subject_breakdown": subject_breakdown,
        "daily_activity": daily_activity,
        "score_distribution": score_distribution,
        "weakest_topics": weakest,
    }

@api_router.get("/")
async def root():
    return {"message": "VisualAI API is running"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

async def seed_admin():
    admin_email = os.environ.get("ADMIN_EMAIL")
    admin_password = os.environ.get("ADMIN_PASSWORD")
    if not admin_email or not admin_password:
        return
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "is_admin": True,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Admin account seeded")
    else:
        updates = {}
        if not existing.get("is_admin"):
            updates["is_admin"] = True
        if not verify_password(admin_password, existing["password_hash"]):
            updates["password_hash"] = hash_password(admin_password)
        if updates:
            await db.users.update_one({"email": admin_email}, {"$set": updates})

@app.on_event("startup")
async def ensure_indexes():
    await db.mastery.create_index([("user_id", 1), ("subject", 1), ("topic", 1)], unique=True)
    await seed_admin()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
