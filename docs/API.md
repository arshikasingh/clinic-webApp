# API Reference

All endpoints are prefixed with `/api`. Auth is JWT — sent either as the `access_token` cookie (set automatically on `/login` and `/register`) or as `Authorization: Bearer <token>`.

Interactive docs:
- Swagger UI: `${BACKEND_URL}/docs`
- ReDoc:      `${BACKEND_URL}/redoc`

Roles: `admin` · `doctor` · `reception` · `patient`. Every authenticated request is automatically scoped to the user's `org_id` (tenant isolation).

---

## Auth

### `POST /api/auth/register`
Create a new clinic + its first admin user. Public.

Request:
```json
{ "clinic_name": "Verdant Family Clinic", "admin_name": "Dr. Alex Doe", "email": "alex@clinic.com", "password": "Strong@123" }
```
Response 200:
```json
{
  "user": { "id": "...", "name": "Dr. Alex Doe", "email": "alex@clinic.com", "role": "admin", "org_id": "..." },
  "organization": { "id": "...", "name": "Verdant Family Clinic", "slug": "verdant-family-clinic", "plan": "free" },
  "access_token": "<jwt>"
}
```
Errors: `400 Email already registered`.

### `POST /api/auth/login`
Public.
```json
{ "email": "admin@demo.clinic", "password": "Admin@123" }
```
Returns the same shape as register. Sets `access_token` (12 h) and `refresh_token` (7 d) httpOnly cookies. `401` on invalid credentials.

### `POST /api/auth/logout`
Authenticated. Clears cookies.

### `GET /api/auth/me`
Authenticated. Returns `{ user, organization }` for the current session.

---

## Users / Staff

### `GET /api/users?role=doctor`
Authenticated. Lists users in the current org. Optional `role` filter (`admin|doctor|reception|patient`).

### `POST /api/users`
**Admin only.** Adds a team member.
```json
{ "name": "Dr. Nida Rao", "email": "nida@clinic.com", "password": "Strong@1", "role": "doctor", "specialization": "Pediatrics", "phone": "+91…" }
```

### `DELETE /api/users/{user_id}`
Admin only. Cannot delete self (`400`).

---

## Patients

### `GET /api/patients?search=name|phone|email`
Authenticated.

### `POST /api/patients`
Admin / reception / doctor.
```json
{ "name": "John Doe", "phone": "9999999999", "email": "john@x.com", "age": 34, "gender": "male", "address": "...", "blood_group": "O+", "notes": "..." }
```

### `GET /api/patients/{id}`
Returns `{ patient, appointments, prescriptions, invoices }` for the patient (scoped to org).

### `DELETE /api/patients/{id}`
Admin / reception.

---

## Appointments

### `GET /api/appointments?doctor_id=...&patient_id=...&date=YYYY-MM-DD&status=...`
Authenticated.
- `doctor` role: auto-filtered to their own appointments.
- `patient` role: auto-filtered to their patient record (matched by email).
Rows are enriched with `patient_name` and `doctor_name`.

### `POST /api/appointments`
Admin / reception / doctor.
```json
{ "patient_id": "...", "doctor_id": "...", "scheduled_at": "2026-07-01T10:30:00.000Z", "reason": "Follow-up" }
```
Server auto-assigns `token_no` per `(org_id, date)`.

### `PATCH /api/appointments/{id}`
Update `status` (`scheduled|in_progress|completed|cancelled`), `scheduled_at`, or `reason`.

### `DELETE /api/appointments/{id}`
Admin / reception.

---

## Prescriptions

### `GET /api/prescriptions?patient_id=...`
Authenticated (scoped).

### `POST /api/prescriptions`
Doctor / admin.
```json
{
  "patient_id": "...",
  "appointment_id": "... (optional)",
  "diagnosis": "Acute viral fever",
  "symptoms": "fever, body ache",
  "items": [{ "medicine": "Paracetamol 500mg", "dosage": "1 tab", "frequency": "TID", "duration": "5 days", "notes": "after meals" }],
  "advice": "Rest, hydration, follow-up in 5 days"
}
```
If `appointment_id` is supplied, the matching appointment is set to `status=completed`.

### `GET /api/prescriptions/{id}/pdf`
Authenticated. Returns `application/pdf` (branded A4 with org name, patient details, medications, signature line).

---

## Medicines

### `GET /api/medicines?search=...`
Authenticated.

### `POST /api/medicines`
Admin / doctor.
```json
{ "name": "Paracetamol 500mg", "composition": "Paracetamol 500mg", "type": "Tablet", "manufacturer": "Acme" }
```

### `DELETE /api/medicines/{id}`
Admin.

---

## Invoices & Payments

### `GET /api/invoices?patient_id=...`
Authenticated. Patient role auto-scoped to own invoices.

### `POST /api/invoices`
Admin / reception.
```json
{
  "patient_id": "...",
  "appointment_id": "... (optional)",
  "lines": [{ "description": "Consultation", "qty": 1, "amount": 500 }, { "description": "Lab test", "qty": 2, "amount": 250 }],
  "tax_pct": 5,
  "discount": 50
}
```
Server computes `subtotal`, `tax`, `total`, sets `status=unpaid`, generates `number = INV-{00001}` per org.

### `POST /api/invoices/{id}/pay`
Admin / reception. Record offline payment.
```json
{ "amount": 500, "method": "cash" }   // method ∈ cash|card|upi|online
```
Updates `paid`, sets `status` to `partial` or `paid` automatically.

### `GET /api/invoices/{id}/pdf`
Returns the invoice PDF (`application/pdf`).

### `POST /api/invoices/{id}/payment-link`  *(Razorpay)*
Admin / reception / patient. Creates a Razorpay order for the outstanding balance.
Response:
```json
{ "order_id": "order_xxx", "amount": 50000, "currency": "INR", "key_id": "rzp_test_xxx" }
```
Frontend uses these values to open Razorpay checkout. If keys are not configured the endpoint returns `400 { ok:false, reason:"not_configured", hint:"..." }`.

### `POST /api/invoices/payment-verify`  *(Razorpay)*
Verifies HMAC signature and credits the invoice.
```json
{ "invoice_id": "...", "razorpay_order_id": "...", "razorpay_payment_id": "...", "razorpay_signature": "..." }
```
On success: invoice `status = paid`, payment pushed to `payments[]`.

---

## Reminders  *(Twilio)*

### `POST /api/reminders/send`
Admin / reception / doctor.
```json
{ "appointment_id": "...", "channel": "sms" }   // channel ∈ sms|whatsapp
```
Sends a templated reminder to the patient's phone. Returns `400 { ok:false, reason:"not_configured", hint:"..." }` if Twilio env vars are empty.

---

## Analytics

### `GET /api/analytics/overview`
Admin (other roles get partial data on the dashboard widget).
```json
{
  "patients": 42, "doctors": 4, "appointments_today": 12, "appointments_total": 386,
  "revenue_total": 184000.0, "revenue_pending": 23200.0,
  "revenue_series": [{ "date": "2026-06-24", "revenue": 6500 }, ...],
  "doctor_stats": [{ "doctor": "Dr. Sarah Patel", "count": 124 }, ...]
}
```

---

## Integrations

### `GET /api/integrations/status`
Reports which integrations are configured in this environment (booleans).
```json
{ "twilio_sms": false, "twilio_whatsapp": false, "razorpay": false }
```

---

## Error Format

All errors return:
```json
{ "detail": "Human readable message" }
```
Validation errors (`422`) return Pydantic's structured array:
```json
{ "detail": [{ "loc": ["body", "email"], "msg": "value is not a valid email address", "type": "value_error.email" }] }
```
The frontend `formatApiError()` helper normalises both forms.
