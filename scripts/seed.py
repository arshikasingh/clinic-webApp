"""Standalone seed script — idempotent.

Run after setting MONGO_URL + DB_NAME (or use the same backend/.env):

    cd backend
    python ../scripts/seed.py

Re-runs are safe; existing docs are not overwritten.
"""
import asyncio
import os
import sys
import uuid
from datetime import datetime, timezone
from pathlib import Path

# Make the backend importable so we reuse the same hashing fn
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from dotenv import load_dotenv
load_dotenv(ROOT / "backend" / ".env")

import bcrypt
from motor.motor_asyncio import AsyncIOMotorClient


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


DEMO_USERS = [
    ("Demo Admin",      "admin@demo.clinic",     "Admin@123",     "admin",     None),
    ("Dr. Sarah Patel", "doctor@demo.clinic",    "Doctor@123",    "doctor",    "General Physician"),
    ("Front Desk",      "reception@demo.clinic", "Reception@123", "reception", None),
    ("John Patient",    "patient@demo.clinic",   "Patient@123",   "patient",   None),
]

MEDICINES = [
    {"name": "Paracetamol 500mg", "composition": "Paracetamol 500mg", "type": "Tablet"},
    {"name": "Amoxicillin 250mg", "composition": "Amoxicillin",       "type": "Capsule"},
    {"name": "Cetirizine 10mg",   "composition": "Cetirizine",        "type": "Tablet"},
    {"name": "Ibuprofen 400mg",   "composition": "Ibuprofen",         "type": "Tablet"},
    {"name": "Azithromycin 500mg","composition": "Azithromycin",      "type": "Tablet"},
]


async def main():
    mongo_url = os.environ["MONGO_URL"]
    db_name = os.environ["DB_NAME"]
    client = AsyncIOMotorClient(mongo_url)
    db = client[db_name]

    org = await db.organizations.find_one({"slug": "demo-clinic"})
    if not org:
        org = {"id": str(uuid.uuid4()), "name": "Demo Clinic", "slug": "demo-clinic",
               "plan": "free", "created_at": now()}
        await db.organizations.insert_one(org)
        print(f"+ org demo-clinic created ({org['id']})")
    else:
        print(f"= org demo-clinic exists ({org['id']})")
    org_id = org["id"]

    for name, email, pw, role, spec in DEMO_USERS:
        if await db.users.find_one({"email": email}):
            print(f"= user {email} exists")
            continue
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "org_id": org_id, "name": name, "email": email,
            "role": role, "specialization": spec, "password_hash": hash_password(pw),
            "created_at": now(),
        })
        print(f"+ user {email} created ({role})")

    if not await db.patients.find_one({"org_id": org_id, "email": "patient@demo.clinic"}):
        await db.patients.insert_one({
            "id": str(uuid.uuid4()), "org_id": org_id, "name": "John Patient",
            "email": "patient@demo.clinic", "phone": "9999999999", "age": 34,
            "gender": "male", "address": "221B Baker Street", "blood_group": "O+",
            "created_at": now(),
        })
        print("+ demo patient record created")

    if not await db.medicines.find_one({"org_id": org_id}):
        meds = []
        for m in MEDICINES:
            d = {**m, "id": str(uuid.uuid4()), "org_id": org_id, "created_at": now()}
            meds.append(d)
        await db.medicines.insert_many(meds)
        print(f"+ {len(meds)} medicines seeded")

    print("\nSeed complete.")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
