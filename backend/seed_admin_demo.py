"""Seed demo data for the admin analytics dashboard.

Creates ~18 fake students with sessions, quiz attempts and mastery rows
spread over the last 30 days. Idempotent: skips students that already exist.
Run: cd /app/backend && python seed_admin_demo.py
"""
import asyncio
import os
import random
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext

from curriculum import CURRICULUM

load_dotenv(Path(__file__).parent / ".env")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
STUDENT_PASSWORD = "student123"

STUDENTS = [
    "Priya Sharma", "Rahul Verma", "Ananya Iyer", "Arjun Mehta", "Sneha Patel",
    "Vikram Singh", "Kavya Nair", "Rohan Gupta", "Ishita Reddy", "Aditya Joshi",
    "Neha Kulkarni", "Karan Malhotra", "Divya Menon", "Siddharth Rao", "Pooja Desai",
    "Amit Choudhary", "Riya Kapoor", "Nikhil Bansal",
]

QUESTION_POOL = {
    "dsa": [
        "Explain binary search tree insertion",
        "What is the time complexity of quicksort?",
        "How does a hash map handle collisions?",
        "Explain recursion with an example",
        "What is a linked list vs an array?",
        "How does Dijkstra's algorithm work?",
    ],
    "dbms": [
        "What is normalization in databases?",
        "Explain ACID properties",
        "What are SQL joins?",
        "How does indexing speed up queries?",
        "Explain transactions and rollback",
        "What is a deadlock in DBMS?",
    ],
}

def iso_days_ago(days: float) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

def make_messages(subject: str, joined_days_ago: float):
    n_turns = random.randint(1, 3)
    msgs = []
    for i in range(n_turns):
        ts = iso_days_ago(joined_days_ago - i * 0.01)
        q = random.choice(QUESTION_POOL[subject])
        msgs.append({"id": str(uuid.uuid4()), "role": "user", "text": q, "created_at": ts})
        msgs.append({"id": str(uuid.uuid4()), "role": "assistant", "text": f"Here is a detailed explanation of: {q.lower()}", "created_at": ts})
    return msgs

async def seed():
    client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    db = client[os.environ["DB_NAME"]]
    password_hash = pwd_context.hash(STUDENT_PASSWORD)
    created = 0

    for name in STUDENTS:
        email = name.lower().replace(" ", ".") + "@student.visualai.com"
        if await db.users.find_one({"email": email}):
            continue

        user_id = str(uuid.uuid4())
        joined = random.uniform(3, 30)
        await db.users.insert_one({
            "id": user_id,
            "email": email,
            "password_hash": password_hash,
            "created_at": iso_days_ago(joined),
            "seed_demo": True,
        })

        session_ids = []
        for _ in range(random.randint(1, 3)):
            subject = random.choice(["dsa", "dbms"])
            s_age = random.uniform(0.2, joined)
            messages = make_messages(subject, s_age)
            sid = str(uuid.uuid4())
            await db.sessions.insert_one({
                "id": sid,
                "user_id": user_id,
                "title": messages[0]["text"][:50],
                "subject": subject,
                "messages": messages,
                "created_at": iso_days_ago(s_age),
                "updated_at": iso_days_ago(s_age - 0.05),
                "seed_demo": True,
            })
            session_ids.append((sid, subject, messages[0]["text"][:50], s_age))

        for _ in range(random.randint(1, 4)):
            sid, subject, title, s_age = random.choice(session_ids)
            a_age = random.uniform(0.1, s_age)
            total = 5
            score = random.choices([1, 2, 3, 4, 5], weights=[1, 2, 3, 3, 2])[0]
            topics = random.sample(CURRICULUM[subject], k=random.randint(1, 3))
            await db.quiz_attempts.insert_one({
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "session_id": sid,
                "session_title": title,
                "subject": subject,
                "quiz_id": str(uuid.uuid4()),
                "score": score,
                "total": total,
                "topics": sorted(topics),
                "percentage": round(score / total * 100),
                "created_at": iso_days_ago(a_age),
                "seed_demo": True,
            })
            for topic in topics:
                await db.mastery.update_one(
                    {"user_id": user_id, "subject": subject, "topic": topic},
                    {"$set": {
                        "score": round(random.uniform(0.15, 0.95), 4),
                        "attempts": random.randint(1, 4),
                        "updated_at": iso_days_ago(a_age),
                        "seed_demo": True,
                    }},
                    upsert=True,
                )
        created += 1

    print(f"Seeded {created} new demo students (existing ones skipped).")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed())
