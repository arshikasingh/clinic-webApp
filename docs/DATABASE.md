# Database Guide — MongoDB

The app is schema-less but every document follows a predictable shape. All collections live in the same database (`DB_NAME`, default `clinic_saas`).

## Collections

### `organizations`
```json
{ "id": "uuid", "name": "Verdant Clinic", "slug": "verdant-clinic", "plan": "free", "created_at": "iso" }
```
Indexes: `slug` (unique).

### `users`
```json
{
  "id": "uuid", "org_id": "uuid", "name": "...", "email": "lower@case",
  "role": "admin|doctor|reception|patient",
  "specialization": "...", "phone": "...",
  "password_hash": "$2b$12$...", "created_at": "iso"
}
```
Indexes: `email` (unique).

### `patients`
```json
{
  "id": "uuid", "org_id": "uuid",
  "name": "...", "phone": "...", "email": "...",
  "age": 34, "gender": "male|female|other",
  "address": "...", "blood_group": "O+", "notes": "...",
  "created_at": "iso"
}
```
Indexes: `(org_id, created_at desc)`.

### `appointments`
```json
{
  "id": "uuid", "org_id": "uuid",
  "patient_id": "uuid", "doctor_id": "uuid",
  "scheduled_at": "iso", "date": "YYYY-MM-DD",
  "token_no": 7, "reason": "...",
  "status": "scheduled|in_progress|completed|cancelled",
  "created_at": "iso"
}
```
Indexes: `(org_id, scheduled_at asc)`.

### `prescriptions`
```json
{
  "id": "uuid", "org_id": "uuid",
  "patient_id": "uuid", "appointment_id": "uuid|null",
  "doctor_id": "uuid", "doctor_name": "...",
  "diagnosis": "...", "symptoms": "...",
  "items": [{ "medicine": "...", "dosage": "...", "frequency": "...", "duration": "...", "notes": "..." }],
  "advice": "...",
  "created_at": "iso"
}
```

### `medicines`
```json
{ "id": "uuid", "org_id": "uuid", "name": "...", "composition": "...", "type": "...", "manufacturer": "...", "created_at": "iso" }
```

### `invoices`
```json
{
  "id": "uuid", "org_id": "uuid",
  "number": "INV-00001", "patient_id": "uuid", "appointment_id": "uuid|null",
  "lines": [{ "description": "...", "qty": 1, "amount": 500.0 }],
  "tax_pct": 5, "discount": 0,
  "subtotal": 500.0, "tax": 25.0, "total": 525.0,
  "paid": 525.0, "status": "unpaid|partial|paid",
  "payments": [{ "amount": 525.0, "method": "cash|card|upi|online", "at": "iso", "rzp_payment_id": "..." }],
  "razorpay_order_id": "...",
  "created_at": "iso"
}
```

### `reminders`
Outbox of every reminder request (success or failure). `{ id, org_id, appointment_id, channel, to, result, created_at }`.

### `tokens`
`{ org_id, date, seq }` — atomic per-day token counter.

### `counters`
`{ org_id, key, value }` — generic per-org counter (used for invoice numbers).

## Migrations

There are no destructive migrations in v1 — Mongo's flexible schema lets us add fields without backfill. The app declares its indexes on startup (`server.py:on_startup`):
```python
await db.users.create_index("email", unique=True)
await db.organizations.create_index("slug", unique=True)
await db.patients.create_index([("org_id", 1), ("created_at", -1)])
await db.appointments.create_index([("org_id", 1), ("scheduled_at", 1)])
await db.invoices.create_index([("org_id", 1), ("created_at", -1)])
await db.prescriptions.create_index([("org_id", 1), ("created_at", -1)])
```
Adding a future field is a code-only change. If you ever need a true migration, write a one-shot script in `scripts/migrations/<timestamp>_<name>.py` and run it once per environment.

## Seeding

Auto-seed runs on every backend startup but is **idempotent** (it only creates docs that don't already exist). To re-seed a fresh DB manually:
```bash
cd backend
python ../scripts/seed.py
```
This creates the `demo-clinic` org with 4 users + 5 medicines + 1 demo patient record.

## Backup & restore

We ship simple wrappers around `mongodump` / `mongorestore`:

```bash
# Backup local DB to ./backups/clinic_saas-YYYYMMDD.gz
./scripts/backup.sh

# Restore from a specific dump file
./scripts/restore.sh ./backups/clinic_saas-20260630.gz
```

For Atlas, set `MONGO_URL` to your Atlas SRV string before running the scripts. Atlas Pro plans also provide **continuous cloud backup** + point-in-time restore via the Atlas UI — recommended for production.

## MongoDB Atlas — connection guide

1. Create an Atlas account at <https://www.mongodb.com/cloud/atlas>.
2. Build a free M0 cluster (or M10+ for production).
3. **Database Access** → add a user `clinicapp` with a strong password and `readWrite` on `clinic_saas`.
4. **Network Access** → IP allowlist:
   - For local dev: add your current IP (Atlas has a one-click "Add Current IP" button).
   - For platform deploys (Railway/Render/Vercel): set `0.0.0.0/0` initially, then tighten using your platform's egress IPs.
5. **Connect** → "Drivers" → copy the SRV string. It looks like:
   `mongodb+srv://clinicapp:<password>@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority`
6. Set in your backend env:
   ```
   MONGO_URL="mongodb+srv://clinicapp:<password>@cluster0.xxxx.mongodb.net/?retryWrites=true&w=majority"
   DB_NAME="clinic_saas"
   ```
7. Restart the backend. The startup log should print `Startup complete` within a couple of seconds.

## Production hygiene

- **Daily backups** — Atlas provides automated snapshots; for self-hosted, schedule `scripts/backup.sh` via cron (e.g. nightly at 02:00 UTC).
- **Retention** — keep 30 daily + 12 monthly. Store off-site (S3/GCS) for disaster recovery.
- **PII** — `users.email`, `patients.phone/email`, prescription text are PII. Encrypt backups at rest. If you operate in regulated regions (HIPAA, GDPR), use Atlas's customer-managed keys + audit logs.
- **Index review** — once you cross ~50k documents per collection, add per-doctor and per-patient compound indexes if the analytics page starts to slow.
