from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import uuid
import logging
import bcrypt
import jwt
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response as FastAPIResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict

from services import twilio_service, razorpay_service, pdf_service

# ---------------- App / DB ----------------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="Clinic SaaS API")
api = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

JWT_ALGO = "HS256"
JWT_SECRET = os.environ["JWT_SECRET"]
Role = Literal["admin", "doctor", "reception", "patient"]


# ---------------- Helpers ----------------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()


def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False


def create_token(user_id: str, org_id: str, role: str, kind: str = "access") -> str:
    expires = timedelta(minutes=60 * 12) if kind == "access" else timedelta(days=7)
    payload = {
        "sub": user_id,
        "org_id": org_id,
        "role": role,
        "type": kind,
        "exp": datetime.now(timezone.utc) + expires,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


def slugify(name: str) -> str:
    s = "".join(c.lower() if c.isalnum() else "-" for c in name).strip("-")
    while "--" in s:
        s = s.replace("--", "-")
    return s or "clinic"


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"id": payload["sub"]})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user.pop("_id", None)
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")


def require_roles(*roles: str):
    async def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Forbidden")
        return user
    return _checker


def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=False, samesite="lax", max_age=60 * 60 * 12, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=False, samesite="lax", max_age=60 * 60 * 24 * 7, path="/")


# ---------------- Models ----------------
class OrgRegister(BaseModel):
    clinic_name: str
    admin_name: str
    email: EmailStr
    password: str = Field(min_length=6)


class LoginBody(BaseModel):
    email: EmailStr
    password: str


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=6)
    role: Role
    specialization: Optional[str] = None
    phone: Optional[str] = None


class PatientIn(BaseModel):
    name: str
    phone: str
    email: Optional[EmailStr] = None
    age: Optional[int] = None
    gender: Optional[Literal["male", "female", "other"]] = None
    address: Optional[str] = None
    blood_group: Optional[str] = None
    notes: Optional[str] = None


class AppointmentIn(BaseModel):
    patient_id: str
    doctor_id: str
    scheduled_at: str  # ISO datetime
    reason: Optional[str] = None


class AppointmentUpdate(BaseModel):
    status: Optional[Literal["scheduled", "in_progress", "completed", "cancelled"]] = None
    scheduled_at: Optional[str] = None
    reason: Optional[str] = None


class PrescriptionItem(BaseModel):
    medicine: str
    dosage: str
    frequency: str
    duration: str
    notes: Optional[str] = None


class PrescriptionIn(BaseModel):
    patient_id: str
    appointment_id: Optional[str] = None
    diagnosis: str
    symptoms: Optional[str] = None
    items: List[PrescriptionItem] = []
    advice: Optional[str] = None


class InvoiceLine(BaseModel):
    description: str
    qty: int = 1
    amount: float


class InvoiceIn(BaseModel):
    patient_id: str
    appointment_id: Optional[str] = None
    lines: List[InvoiceLine]
    tax_pct: float = 0
    discount: float = 0


class InvoicePayment(BaseModel):
    amount: float
    method: Literal["cash", "card", "upi", "online"] = "cash"


class MedicineIn(BaseModel):
    name: str
    composition: Optional[str] = None
    type: Optional[str] = None
    manufacturer: Optional[str] = None


# ---------------- Auth ----------------
@api.post("/auth/register")
async def register_org(body: OrgRegister, response: Response):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already registered")

    org_id = str(uuid.uuid4())
    base_slug = slugify(body.clinic_name)
    slug = base_slug
    n = 1
    while await db.organizations.find_one({"slug": slug}):
        n += 1
        slug = f"{base_slug}-{n}"

    org = {
        "id": org_id,
        "name": body.clinic_name,
        "slug": slug,
        "plan": "free",
        "created_at": now_iso(),
    }
    await db.organizations.insert_one(org)
    org.pop("_id", None)

    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "org_id": org_id,
        "name": body.admin_name,
        "email": email,
        "role": "admin",
        "password_hash": hash_password(body.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)

    access = create_token(user_id, org_id, "admin", "access")
    refresh = create_token(user_id, org_id, "admin", "refresh")
    set_auth_cookies(response, access, refresh)
    user.pop("_id", None)
    user.pop("password_hash", None)
    return {"user": user, "organization": org, "access_token": access}


@api.post("/auth/login")
async def login(body: LoginBody, response: Response):
    email = body.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(body.password, user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    org = await db.organizations.find_one({"id": user["org_id"]}, {"_id": 0})
    access = create_token(user["id"], user["org_id"], user["role"], "access")
    refresh = create_token(user["id"], user["org_id"], user["role"], "refresh")
    set_auth_cookies(response, access, refresh)
    user.pop("_id", None)
    user.pop("password_hash", None)
    return {"user": user, "organization": org, "access_token": access}


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    org = await db.organizations.find_one({"id": user["org_id"]}, {"_id": 0})
    return {"user": user, "organization": org}


# ---------------- Users (Staff Management) ----------------
@api.get("/users")
async def list_users(user: dict = Depends(get_current_user), role: Optional[str] = None):
    q = {"org_id": user["org_id"]}
    if role:
        q["role"] = role
    rows = await db.users.find(q, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(500)
    return rows


@api.post("/users")
async def create_user(body: UserCreate, user: dict = Depends(require_roles("admin"))):
    email = body.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email already in use")
    doc = {
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "name": body.name,
        "email": email,
        "role": body.role,
        "specialization": body.specialization,
        "phone": body.phone,
        "password_hash": hash_password(body.password),
        "created_at": now_iso(),
    }
    await db.users.insert_one(doc)
    doc.pop("_id", None)
    doc.pop("password_hash", None)
    return doc


@api.delete("/users/{uid}")
async def delete_user(uid: str, user: dict = Depends(require_roles("admin"))):
    if uid == user["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    res = await db.users.delete_one({"id": uid, "org_id": user["org_id"]})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}


# ---------------- Patients ----------------
@api.get("/patients")
async def list_patients(user: dict = Depends(get_current_user), search: Optional[str] = None):
    q = {"org_id": user["org_id"]}
    if search:
        q["$or"] = [
            {"name": {"$regex": search, "$options": "i"}},
            {"phone": {"$regex": search, "$options": "i"}},
            {"email": {"$regex": search, "$options": "i"}},
        ]
    rows = await db.patients.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return rows


@api.post("/patients")
async def create_patient(body: PatientIn, user: dict = Depends(require_roles("admin", "reception", "doctor"))):
    doc = body.model_dump()
    doc.update({
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "created_at": now_iso(),
    })
    await db.patients.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.get("/patients/{pid}")
async def get_patient(pid: str, user: dict = Depends(get_current_user)):
    p = await db.patients.find_one({"id": pid, "org_id": user["org_id"]}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Patient not found")
    appts = await db.appointments.find({"patient_id": pid, "org_id": user["org_id"]}, {"_id": 0}).sort("scheduled_at", -1).to_list(200)
    rx = await db.prescriptions.find({"patient_id": pid, "org_id": user["org_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    invs = await db.invoices.find({"patient_id": pid, "org_id": user["org_id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"patient": p, "appointments": appts, "prescriptions": rx, "invoices": invs}


@api.delete("/patients/{pid}")
async def delete_patient(pid: str, user: dict = Depends(require_roles("admin", "reception"))):
    res = await db.patients.delete_one({"id": pid, "org_id": user["org_id"]})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# ---------------- Appointments ----------------
async def _next_token(org_id: str, date_str: str) -> int:
    res = await db.tokens.find_one_and_update(
        {"org_id": org_id, "date": date_str},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=True,
    )
    return res["seq"] if res else 1


@api.get("/appointments")
async def list_appointments(
    user: dict = Depends(get_current_user),
    doctor_id: Optional[str] = None,
    patient_id: Optional[str] = None,
    date: Optional[str] = None,  # YYYY-MM-DD
    status: Optional[str] = None,
):
    q = {"org_id": user["org_id"]}
    if user["role"] == "doctor":
        q["doctor_id"] = user["id"]
    elif user["role"] == "patient":
        # patient sees only their appointments by linked patient record (email match)
        p = await db.patients.find_one({"org_id": user["org_id"], "email": user["email"]}, {"_id": 0})
        q["patient_id"] = p["id"] if p else "__none__"
    if doctor_id:
        q["doctor_id"] = doctor_id
    if patient_id:
        q["patient_id"] = patient_id
    if status:
        q["status"] = status
    if date:
        q["scheduled_at"] = {"$gte": f"{date}T00:00:00", "$lte": f"{date}T23:59:59.999"}
    rows = await db.appointments.find(q, {"_id": 0}).sort("scheduled_at", 1).to_list(1000)
    # enrich names
    pid_set = {r["patient_id"] for r in rows}
    did_set = {r["doctor_id"] for r in rows}
    pats = {p["id"]: p["name"] for p in await db.patients.find({"id": {"$in": list(pid_set)}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    docs = {d["id"]: d["name"] for d in await db.users.find({"id": {"$in": list(did_set)}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    for r in rows:
        r["patient_name"] = pats.get(r["patient_id"], "—")
        r["doctor_name"] = docs.get(r["doctor_id"], "—")
    return rows


@api.post("/appointments")
async def create_appointment(body: AppointmentIn, user: dict = Depends(require_roles("admin", "reception", "doctor"))):
    if not await db.patients.find_one({"id": body.patient_id, "org_id": user["org_id"]}):
        raise HTTPException(status_code=400, detail="Patient not found")
    if not await db.users.find_one({"id": body.doctor_id, "org_id": user["org_id"], "role": "doctor"}):
        raise HTTPException(status_code=400, detail="Doctor not found")
    date_str = body.scheduled_at[:10]
    token_no = await _next_token(user["org_id"], date_str)
    doc = {
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "patient_id": body.patient_id,
        "doctor_id": body.doctor_id,
        "scheduled_at": body.scheduled_at,
        "reason": body.reason,
        "status": "scheduled",
        "token_no": token_no,
        "date": date_str,
        "created_at": now_iso(),
    }
    await db.appointments.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.patch("/appointments/{aid}")
async def update_appointment(aid: str, body: AppointmentUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        return {"ok": True}
    res = await db.appointments.update_one({"id": aid, "org_id": user["org_id"]}, {"$set": updates})
    if not res.matched_count:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


@api.delete("/appointments/{aid}")
async def delete_appointment(aid: str, user: dict = Depends(require_roles("admin", "reception"))):
    res = await db.appointments.delete_one({"id": aid, "org_id": user["org_id"]})
    if not res.deleted_count:
        raise HTTPException(status_code=404, detail="Not found")
    return {"ok": True}


# ---------------- Prescriptions ----------------
@api.get("/prescriptions")
async def list_prescriptions(user: dict = Depends(get_current_user), patient_id: Optional[str] = None):
    q = {"org_id": user["org_id"]}
    if user["role"] == "doctor":
        q["doctor_id"] = user["id"]
    if user["role"] == "patient":
        p = await db.patients.find_one({"org_id": user["org_id"], "email": user["email"]}, {"_id": 0})
        q["patient_id"] = p["id"] if p else "__none__"
    if patient_id:
        q["patient_id"] = patient_id
    rows = await db.prescriptions.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    pid_set = {r["patient_id"] for r in rows}
    pats = {p["id"]: p["name"] for p in await db.patients.find({"id": {"$in": list(pid_set)}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    for r in rows:
        r["patient_name"] = pats.get(r["patient_id"], "—")
    return rows


@api.post("/prescriptions")
async def create_prescription(body: PrescriptionIn, user: dict = Depends(require_roles("doctor", "admin"))):
    doc = body.model_dump()
    doc.update({
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "doctor_id": user["id"],
        "doctor_name": user["name"],
        "created_at": now_iso(),
    })
    await db.prescriptions.insert_one(doc)
    if body.appointment_id:
        await db.appointments.update_one(
            {"id": body.appointment_id, "org_id": user["org_id"]},
            {"$set": {"status": "completed"}},
        )
    doc.pop("_id", None)
    return doc


# ---------------- Medicines ----------------
@api.get("/medicines")
async def list_medicines(user: dict = Depends(get_current_user), search: Optional[str] = None):
    q = {"org_id": user["org_id"]}
    if search:
        q["name"] = {"$regex": search, "$options": "i"}
    return await db.medicines.find(q, {"_id": 0}).sort("name", 1).to_list(500)


@api.post("/medicines")
async def create_medicine(body: MedicineIn, user: dict = Depends(require_roles("admin", "doctor"))):
    doc = body.model_dump()
    doc.update({"id": str(uuid.uuid4()), "org_id": user["org_id"], "created_at": now_iso()})
    await db.medicines.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.delete("/medicines/{mid}")
async def delete_medicine(mid: str, user: dict = Depends(require_roles("admin"))):
    await db.medicines.delete_one({"id": mid, "org_id": user["org_id"]})
    return {"ok": True}


# ---------------- Invoices ----------------
def _invoice_totals(lines, tax_pct, discount):
    sub = sum(ln["amount"] * ln["qty"] for ln in lines)
    tax = sub * (tax_pct / 100.0)
    total = sub + tax - discount
    return round(sub, 2), round(tax, 2), round(total, 2)


@api.get("/invoices")
async def list_invoices(user: dict = Depends(get_current_user), patient_id: Optional[str] = None):
    q = {"org_id": user["org_id"]}
    if patient_id:
        q["patient_id"] = patient_id
    if user["role"] == "patient":
        p = await db.patients.find_one({"org_id": user["org_id"], "email": user["email"]}, {"_id": 0})
        q["patient_id"] = p["id"] if p else "__none__"
    rows = await db.invoices.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    pid_set = {r["patient_id"] for r in rows}
    pats = {p["id"]: p["name"] for p in await db.patients.find({"id": {"$in": list(pid_set)}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)}
    for r in rows:
        r["patient_name"] = pats.get(r["patient_id"], "—")
    return rows


@api.post("/invoices")
async def create_invoice(body: InvoiceIn, user: dict = Depends(require_roles("admin", "reception"))):
    lines = [ln.model_dump() for ln in body.lines]
    sub, tax, total = _invoice_totals(lines, body.tax_pct, body.discount)
    seq = await db.counters.find_one_and_update(
        {"org_id": user["org_id"], "key": "invoice"},
        {"$inc": {"value": 1}},
        upsert=True,
        return_document=True,
    )
    num = (seq.get("value") if seq else 1) or 1
    doc = {
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "patient_id": body.patient_id,
        "appointment_id": body.appointment_id,
        "lines": lines,
        "tax_pct": body.tax_pct,
        "discount": body.discount,
        "subtotal": sub,
        "tax": tax,
        "total": total,
        "paid": 0.0,
        "status": "unpaid",
        "number": f"INV-{num:05d}",
        "payments": [],
        "created_at": now_iso(),
    }
    await db.invoices.insert_one(doc)
    doc.pop("_id", None)
    return doc


@api.post("/invoices/{iid}/pay")
async def pay_invoice(iid: str, body: InvoicePayment, user: dict = Depends(require_roles("admin", "reception"))):
    inv = await db.invoices.find_one({"id": iid, "org_id": user["org_id"]})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    new_paid = round(float(inv.get("paid", 0)) + body.amount, 2)
    status = "paid" if new_paid >= inv["total"] else ("partial" if new_paid > 0 else "unpaid")
    payment = {"amount": body.amount, "method": body.method, "at": now_iso()}
    await db.invoices.update_one(
        {"id": iid, "org_id": user["org_id"]},
        {"$set": {"paid": new_paid, "status": status}, "$push": {"payments": payment}},
    )
    inv = await db.invoices.find_one({"id": iid}, {"_id": 0})
    return inv


# ---------------- Analytics ----------------
@api.get("/analytics/overview")
async def analytics_overview(user: dict = Depends(get_current_user)):
    org_id = user["org_id"]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    patient_count = await db.patients.count_documents({"org_id": org_id})
    doctor_count = await db.users.count_documents({"org_id": org_id, "role": "doctor"})
    appt_today = await db.appointments.count_documents({"org_id": org_id, "date": today})
    appt_total = await db.appointments.count_documents({"org_id": org_id})

    # revenue last 7 days
    invs = await db.invoices.find({"org_id": org_id}, {"_id": 0}).to_list(5000)
    revenue_total = round(sum(i.get("paid", 0) for i in invs), 2)
    pending_total = round(sum(max(i.get("total", 0) - i.get("paid", 0), 0) for i in invs), 2)

    # last 7 day buckets
    from collections import defaultdict
    daily = defaultdict(float)
    for i in invs:
        d = (i.get("created_at") or "")[:10]
        if d:
            daily[d] += i.get("paid", 0)
    series = []
    for n in range(6, -1, -1):
        d = (datetime.now(timezone.utc) - timedelta(days=n)).strftime("%Y-%m-%d")
        series.append({"date": d, "revenue": round(daily.get(d, 0), 2)})

    # per-doctor appointment counts
    appts = await db.appointments.find({"org_id": org_id}, {"_id": 0}).to_list(5000)
    per_doctor = defaultdict(int)
    for a in appts:
        per_doctor[a["doctor_id"]] += 1
    doctors = {u["id"]: u["name"] for u in await db.users.find({"org_id": org_id, "role": "doctor"}, {"_id": 0, "id": 1, "name": 1}).to_list(500)}
    doctor_stats = [{"doctor": doctors.get(k, "—"), "count": v} for k, v in per_doctor.items()]

    return {
        "patients": patient_count,
        "doctors": doctor_count,
        "appointments_today": appt_today,
        "appointments_total": appt_total,
        "revenue_total": revenue_total,
        "revenue_pending": pending_total,
        "revenue_series": series,
        "doctor_stats": doctor_stats,
    }


# ---------------- Health ----------------
@api.get("/")
async def root():
    return {"status": "ok", "service": "Clinic SaaS"}


# ---------------- Reminders (Twilio) ----------------
class ReminderIn(BaseModel):
    appointment_id: str
    channel: Literal["sms", "whatsapp"] = "sms"


@api.get("/integrations/status")
async def integrations_status(user: dict = Depends(get_current_user)):
    return {
        "twilio_sms": twilio_service.is_configured("sms"),
        "twilio_whatsapp": twilio_service.is_configured("whatsapp"),
        "razorpay": razorpay_service.is_configured(),
    }


@api.post("/reminders/send")
async def send_reminder(body: ReminderIn, user: dict = Depends(require_roles("admin", "reception", "doctor"))):
    appt = await db.appointments.find_one({"id": body.appointment_id, "org_id": user["org_id"]}, {"_id": 0})
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    patient = await db.patients.find_one({"id": appt["patient_id"], "org_id": user["org_id"]}, {"_id": 0})
    if not patient or not patient.get("phone"):
        raise HTTPException(status_code=400, detail="Patient has no phone number")
    doctor = await db.users.find_one({"id": appt["doctor_id"]}, {"_id": 0})
    when = appt["scheduled_at"].replace("T", " ")[:16]
    org = await db.organizations.find_one({"id": user["org_id"]}, {"_id": 0})
    body_text = (
        f"Reminder: appointment at {org.get('name', 'the clinic')} on {when} "
        f"with Dr. {doctor.get('name', '')} (Token #{appt.get('token_no', '-')})."
    )
    result = twilio_service.send_message(patient["phone"], body_text, body.channel)
    await db.reminders.insert_one({
        "id": str(uuid.uuid4()),
        "org_id": user["org_id"],
        "appointment_id": body.appointment_id,
        "channel": body.channel,
        "to": patient["phone"],
        "result": result,
        "created_at": now_iso(),
    })
    if not result.get("ok"):
        raise HTTPException(status_code=400, detail=result)
    return result


# ---------------- Razorpay ----------------
class RzpVerify(BaseModel):
    invoice_id: str
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


@api.post("/invoices/{iid}/payment-link")
async def create_payment_link(iid: str, user: dict = Depends(require_roles("admin", "reception", "patient"))):
    inv = await db.invoices.find_one({"id": iid, "org_id": user["org_id"]}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    balance = max(inv["total"] - inv.get("paid", 0), 0)
    if balance <= 0:
        raise HTTPException(status_code=400, detail="Invoice already paid")
    res = razorpay_service.create_order(balance, receipt=inv["number"], notes={"invoice_id": iid, "org_id": user["org_id"]})
    if not res.get("ok"):
        raise HTTPException(status_code=400, detail=res)
    await db.invoices.update_one({"id": iid}, {"$set": {"razorpay_order_id": res["order"]["id"]}})
    return {"order_id": res["order"]["id"], "amount": res["order"]["amount"], "currency": res["order"]["currency"], "key_id": res["key_id"]}


@api.post("/invoices/payment-verify")
async def verify_payment(body: RzpVerify, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": body.invoice_id, "org_id": user["org_id"]}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    if not razorpay_service.verify_signature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature):
        raise HTTPException(status_code=400, detail="Signature verification failed")
    balance = max(inv["total"] - inv.get("paid", 0), 0)
    new_paid = round(inv.get("paid", 0) + balance, 2)
    payment = {"amount": balance, "method": "online", "at": now_iso(), "rzp_payment_id": body.razorpay_payment_id}
    await db.invoices.update_one(
        {"id": body.invoice_id, "org_id": user["org_id"]},
        {"$set": {"paid": new_paid, "status": "paid"}, "$push": {"payments": payment}},
    )
    return {"ok": True}


# ---------------- PDF ----------------
@api.get("/invoices/{iid}/pdf")
async def invoice_pdf_route(iid: str, user: dict = Depends(get_current_user)):
    inv = await db.invoices.find_one({"id": iid, "org_id": user["org_id"]}, {"_id": 0})
    if not inv:
        raise HTTPException(status_code=404, detail="Invoice not found")
    patient = await db.patients.find_one({"id": inv["patient_id"]}, {"_id": 0}) or {}
    org = await db.organizations.find_one({"id": user["org_id"]}, {"_id": 0}) or {}
    pdf = pdf_service.invoice_pdf(inv, patient, org)
    return FastAPIResponse(
        content=pdf, media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{inv.get("number", "invoice")}.pdf"'},
    )


@api.get("/prescriptions/{rid}/pdf")
async def prescription_pdf_route(rid: str, user: dict = Depends(get_current_user)):
    rx = await db.prescriptions.find_one({"id": rid, "org_id": user["org_id"]}, {"_id": 0})
    if not rx:
        raise HTTPException(status_code=404, detail="Prescription not found")
    patient = await db.patients.find_one({"id": rx["patient_id"]}, {"_id": 0}) or {}
    org = await db.organizations.find_one({"id": user["org_id"]}, {"_id": 0}) or {}
    pdf = pdf_service.prescription_pdf(rx, patient, org)
    return FastAPIResponse(
        content=pdf, media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="rx-{rid[:8]}.pdf"'},
    )


# ---------------- Seed Demo Org ----------------
DEMO_USERS = [
    ("Demo Admin", "admin@demo.clinic", "Admin@123", "admin", None),
    ("Dr. Sarah Patel", "doctor@demo.clinic", "Doctor@123", "doctor", "General Physician"),
    ("Front Desk", "reception@demo.clinic", "Reception@123", "reception", None),
    ("John Patient", "patient@demo.clinic", "Patient@123", "patient", None),
]


async def seed_demo():
    org = await db.organizations.find_one({"slug": "demo-clinic"})
    if not org:
        org_id = str(uuid.uuid4())
        org = {"id": org_id, "name": "Demo Clinic", "slug": "demo-clinic", "plan": "free", "created_at": now_iso()}
        await db.organizations.insert_one(org)
    org_id = org["id"]

    for name, email, pw, role, spec in DEMO_USERS:
        existing = await db.users.find_one({"email": email})
        if not existing:
            await db.users.insert_one({
                "id": str(uuid.uuid4()),
                "org_id": org_id,
                "name": name,
                "email": email,
                "role": role,
                "specialization": spec,
                "password_hash": hash_password(pw),
                "created_at": now_iso(),
            })

    # link patient user to patient record
    p_user = await db.users.find_one({"email": "patient@demo.clinic"})
    if p_user and not await db.patients.find_one({"org_id": org_id, "email": "patient@demo.clinic"}):
        await db.patients.insert_one({
            "id": str(uuid.uuid4()),
            "org_id": org_id,
            "name": p_user["name"],
            "email": "patient@demo.clinic",
            "phone": "9999999999",
            "age": 34,
            "gender": "male",
            "address": "221B Baker Street",
            "blood_group": "O+",
            "created_at": now_iso(),
        })

    # seed a few medicines
    if not await db.medicines.find_one({"org_id": org_id}):
        meds = [
            {"name": "Paracetamol 500mg", "composition": "Paracetamol 500mg", "type": "Tablet"},
            {"name": "Amoxicillin 250mg", "composition": "Amoxicillin", "type": "Capsule"},
            {"name": "Cetirizine 10mg", "composition": "Cetirizine", "type": "Tablet"},
            {"name": "Ibuprofen 400mg", "composition": "Ibuprofen", "type": "Tablet"},
            {"name": "Azithromycin 500mg", "composition": "Azithromycin", "type": "Tablet"},
        ]
        for m in meds:
            m.update({"id": str(uuid.uuid4()), "org_id": org_id, "created_at": now_iso()})
        await db.medicines.insert_many(meds)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.organizations.create_index("slug", unique=True)
    await db.patients.create_index([("org_id", 1), ("created_at", -1)])
    await db.appointments.create_index([("org_id", 1), ("scheduled_at", 1)])
    await db.invoices.create_index([("org_id", 1), ("created_at", -1)])
    await db.prescriptions.create_index([("org_id", 1), ("created_at", -1)])
    await seed_demo()
    logger.info("Startup complete")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


app.include_router(api)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
