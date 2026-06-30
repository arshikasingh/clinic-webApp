# Clinic Management SaaS – PRD

## Original Problem Statement
Build a production-ready **multi-tenant Clinic Management SaaS** delivered in 3 phases.
- **Phase 1 – Foundation:** modern responsive UI, auth, admin/doctor/reception dashboards, patient portal, role-based access, secure DB, mobile-first, isolated per-clinic data.
- **Phase 2 – Core:** patient registration, doctor management, appointment booking, calendar, token system, history, digital prescriptions, medicine DB, lab reports, invoices, payment tracking, SMS/WhatsApp reminders, search/filter, reports, analytics, dark mode.
- **Phase 3 – Premium:** AI chatbot/Rx/symptom summary, advanced analytics, email/WhatsApp reminders, online payments, file upload, PDF, multi-language, audit logs, backups, notifications, settings, subscriptions, admin billing, API support, animations.

“Production-ready multi-tenant SaaS where every organization has its own isolated data, users, settings and billing. New organizations should be able to sign up without any developer intervention.”

## User Choices (gathered on first turn)
- Auth: **JWT-based custom auth (email+password)**
- AI integration: **Deferred (Phase 3)**
- SMS/WhatsApp: **Twilio (deferred)**
- Payments: **Razorpay (deferred)**
- MVP scope: **Phase 1 + core Phase 2 first**

## Architecture
- **Backend:** FastAPI single-file (`/app/backend/server.py`) + MongoDB via Motor. JWT via PyJWT + bcrypt. Every document tagged with `org_id`; all queries scoped by it = strict tenant isolation. UUID string ids only (no ObjectId leaks).
- **Frontend:** React + react-router + shadcn/ui + Tailwind + framer-motion + recharts + next-themes. AuthContext stores user/org and uses JWT cookies with Bearer-token fallback (localStorage). Role-based sidebar in `DashboardLayout`.
- **Design language:** Organic & Earthy (green palette `#3A5A40`), Manrope display + IBM Plex Sans body, flat surfaces with subtle borders, light + dark themes.

## Core Personas
- **Clinic Admin** – owns the org, manages staff/roles, sees analytics.
- **Doctor** – queue, patient records, digital Rx, medicines.
- **Reception** – patient registration, appointments/tokens, invoices/payments.
- **Patient** – portal: own appointments / prescriptions / invoices.

## What's Implemented (2026-06-30)
- Multi-tenant signup (`/api/auth/register` creates org + admin) with auto unique slug.
- JWT login/me/logout with httpOnly cookies + Bearer fallback.
- Demo clinic pre-seeded with 4 roles + 5 medicines + 1 patient record.
- Patients CRUD + search (name/phone/email) + detail view with appts/Rx/invoices tabs.
- Staff & Roles management (admin-only).
- Doctors directory.
- Appointments with calendar date picker, token auto-numbering, status workflow.
- Digital prescriptions with medication line items + medicine autocomplete.
- Medicine database with search.
- Invoices with line items, tax, discount, multi-payment tracking (cash/card/upi/online).
- Analytics dashboard: KPI cards, 7-day revenue line chart, per-doctor bar chart.
- Dark mode toggle (next-themes), responsive sidebar w/ mobile hamburger.
- All endpoints `/api/*` prefixed; multi-tenant isolation verified end-to-end.
- **Twilio SMS + WhatsApp reminders** (skeleton — empty keys → friendly hint toast). UI: Remind dropdown per appointment.
- **Razorpay checkout** for invoice online payments (skeleton — empty keys → friendly hint toast). Server-side signature verification + webhook-ready helpers in place.
- **PDF generation** (live, local via reportlab) for both invoices and prescriptions. Download buttons on each row/card.


## Test Status
- Iteration 1: blocked on `/auth/register` 500 (ObjectId leak) → fixed.
- Iteration 2: **100% backend / 100% frontend** pass. No blockers.

## Backlog (Prioritized)
**P0 (Phase 2 polish)**
- Lab reports model + upload (file storage integration).
- SMS / WhatsApp reminders via Twilio.
- Reports export (CSV / PDF).

**P1 (Phase 3 high-impact)**
- Razorpay online payment for invoices + subscription billing for plans.
- AI prescription assistant + symptom summary (Claude/Gemini via Emergent Universal Key).
- Email reminders (Resend/SendGrid).
- PDF generation for invoices + prescriptions.
- Audit logs + notifications.

**P2**
- Multi-language i18n.
- Public API + API keys per org.
- Admin billing / subscription plans UI.
- Advanced doctor / revenue analytics with date-range filters.
- Backups & data export.

## Next Tasks
1. Lab reports + file uploads (Phase 2 completion).
2. Twilio SMS/WhatsApp reminders.
3. Razorpay payments + subscriptions.
4. AI features (Phase 3 start) via Emergent Universal Key.
