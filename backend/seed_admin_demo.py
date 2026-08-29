"""Seed large-scale demo data for the admin analytics dashboard.

Creates ~1960 students (total ~2000 with existing) of which ~345 are active
in the last 30 days (sessions, quiz attempts, mastery). Idempotent.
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
STUDENT_PASSWORD = os.environ["SEED_STUDENT_PASSWORD"]

TOTAL_NEW_STUDENTS = 1960
ACTIVE_NEW_STUDENTS = 345
SIGNUP_WINDOW_DAYS = 90
ACTIVITY_WINDOW_DAYS = 30
BATCH = 500

FIRST_NAMES = [
    "Priya", "Rahul", "Ananya", "Arjun", "Sneha", "Vikram", "Kavya", "Rohan", "Ishita", "Aditya",
    "Neha", "Karan", "Divya", "Siddharth", "Pooja", "Amit", "Riya", "Nikhil", "Meera", "Varun",
    "Tanvi", "Harsh", "Shreya", "Manish", "Aisha", "Dev", "Nandini", "Sameer", "Lakshmi", "Yash",
]
LAST_NAMES = [
    "Sharma", "Verma", "Iyer", "Mehta", "Patel", "Singh", "Nair", "Gupta", "Reddy", "Joshi",
    "Kulkarni", "Malhotra", "Menon", "Rao", "Desai", "Choudhary", "Kapoor", "Bansal", "Bose", "Pillai",
]

QUESTION_POOL = {
    "dsa": [
        "Explain binary search tree insertion",
        "What is the time complexity of quicksort?",
        "How does a hash map handle collisions?",
        "Explain recursion with an example",
        "What is a linked list vs an array?",
        "How does Dijkstra's algorithm work?",
        "Explain dynamic programming with memoization",
        "What are AVL tree rotations?",
    ],
    "dbms": [
        "What is normalization in databases?",
        "Explain ACID properties",
        "What are SQL joins?",
        "How does indexing speed up queries?",
        "Explain transactions and rollback",
        "What is a deadlock in DBMS?",
        "Explain B+ tree indexing",
    ],
}

def iso_days_ago(days: float) -> str:
    return (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()

def pick_subject() -> str:
    return "dsa" if random.random() < 0.65 else "dbms"

def make_messages(subject: str, age_days: float):
    msgs = []
    for i in range(random.randint(1, 2)):
        ts = iso_days_ago(max(age_days - i * 0.01, 0.01))
        q = random.choice(QUESTION_POOL[subject])
        msgs.append({"id": str(uuid.uuid4()), "role": "user", "text": q, "created_at": ts})
        msgs.append({"id": str(uuid.uuid4()), "role": "assistant", "text": f"Here is a detailed explanation of: {q.lower()}", "created_at": ts})
    return msgs

async def insert_batches(coll, docs):
    for i in range(0, len(docs), BATCH):
        chunk = docs[i:i + BATCH]
        if chunk:
            await coll.insert_many(chunk)

async def seed():
    client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    db = client[os.environ["DB_NAME"]]

    existing_seeded = await db.users.count_documents({"seed_demo": True})
    if existing_seeded >= 1000:
        print(f"Already seeded at scale ({existing_seeded} demo students) — nothing to do.")
        client.close()
        return

    password_hash = pwd_context.hash(STUDENT_PASSWORD)
    users, sessions, attempts, mastery = [], [], [], []

    for i in range(TOTAL_NEW_STUDENTS):
        fn = random.choice(FIRST_NAMES)
        ln = random.choice(LAST_NAMES)
        email = f"{fn.lower()}.{ln.lower()}{i:04d}@student.visualai.com"
        user_id = str(uuid.uuid4())
        is_active = i < ACTIVE_NEW_STUDENTS

        if is_active:
            joined = random.uniform(5, SIGNUP_WINDOW_DAYS)
        else:
            # signups skewed toward recent days (growing platform)
            joined = SIGNUP_WINDOW_DAYS * (random.random() ** 1.6)

        users.append({
            "id": user_id,
            "email": email,
            "password_hash": password_hash,
            "created_at": iso_days_ago(joined),
            "seed_demo": True,
        })

        if not is_active:
            continue

        user_sessions = []
        for _ in range(random.randint(1, 4)):
            subject = pick_subject()
            s_age = random.uniform(0.1, min(joined, ACTIVITY_WINDOW_DAYS - 0.1))
            messages = make_messages(subject, s_age)
            sid = str(uuid.uuid4())
            sessions.append({
                "id": sid,
                "user_id": user_id,
                "title": messages[0]["text"][:50],
                "subject": subject,
                "messages": messages,
                "created_at": iso_days_ago(s_age),
                "updated_at": iso_days_ago(max(s_age - 0.05, 0.01)),
                "seed_demo": True,
            })
            user_sessions.append((sid, subject, messages[0]["text"][:50], s_age))

        seen_topics = {}
        for _ in range(random.randint(1, 6)):
            sid, subject, title, s_age = random.choice(user_sessions)
            a_age = random.uniform(0.05, s_age)
            total = 5
            score = random.choices([0, 1, 2, 3, 4, 5], weights=[1, 2, 3, 4, 4, 3])[0]
            topics = random.sample(CURRICULUM[subject], k=random.randint(1, 3))
            attempts.append({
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
                seen_topics[(subject, topic)] = {
                    "user_id": user_id,
                    "subject": subject,
                    "topic": topic,
                    "score": round(random.uniform(0.1, 0.98), 4),
                    "attempts": random.randint(1, 5),
                    "updated_at": iso_days_ago(a_age),
                    "seed_demo": True,
                }
        mastery.extend(seen_topics.values())

    await insert_batches(db.users, users)
    await insert_batches(db.sessions, sessions)
    await insert_batches(db.quiz_attempts, attempts)
    await insert_batches(db.mastery, mastery)

    print(f"Seeded {len(users)} students ({ACTIVE_NEW_STUDENTS} active), "
          f"{len(sessions)} sessions, {len(attempts)} quiz attempts, {len(mastery)} mastery rows.")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed())
