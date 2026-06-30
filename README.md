# Verdant Clinic — Multi-Tenant Clinic Management SaaS

A production-ready, multi-tenant Clinic Management SaaS built with **FastAPI + React + MongoDB**. Each clinic gets an isolated workspace with its own users, patients, appointments, prescriptions, invoices and analytics. JWT-based auth, role-based access (Admin · Doctor · Reception · Patient), Twilio SMS/WhatsApp reminders, Razorpay online payments, and PDF generation for invoices and prescriptions.

> 100% portable. No proprietary SDKs. Deploy anywhere with just source + env vars.

---

## Table of Contents
1. [Features](#features)
2. [Tech Stack](#tech-stack)
3. [Folder Structure](#folder-structure)
4. [Quick Start (Local)](#quick-start-local)
5. [Docker Setup](#docker-setup)
6. [Environment Variables](#environment-variables)
7. [Demo Accounts](#demo-accounts)
8. [API Documentation](#api-documentation)
9. [Database](#database)
10. [Production Deployment](#production-deployment)
11. [Architecture](#architecture)
12. [Security](#security)
13. [License](#license)

---

## Features

| Phase | Feature | Status |
|-------|---------|--------|
| **Foundation** | Multi-tenant org signup (isolated data per clinic) | done |
|  | JWT auth (httpOnly cookies + Bearer fallback) | done |
|  | Role-based access (Admin · Doctor · Reception · Patient) | done |
|  | Responsive UI · Dark mode · Mobile-first | done |
| **Core** | Patient registration, search, history | done |
|  | Doctor management, staff & roles | done |
|  | Appointment booking + calendar + auto token numbers | done |
|  | Digital prescriptions + medicine database | done |
|  | Invoices with line items, tax, discount, payments | done |
|  | Analytics dashboard (revenue, doctor performance) | done |
| **Integrations** | Twilio SMS + WhatsApp reminders | done (env-driven) |
|  | Razorpay online payments + signature verification | done (env-driven) |
|  | PDF generation for invoices + prescriptions | done (reportlab) |
| **Premium** (roadmap) | AI assistants, Email reminders, Subscriptions, Audit logs, i18n | planned |

---

## Tech Stack

**Backend:** Python 3.11 · FastAPI · Motor (async MongoDB driver) · PyJWT · bcrypt · ReportLab · Twilio SDK · Razorpay SDK

**Frontend:** React 19 · React Router 7 · TailwindCSS · shadcn/ui · framer-motion · recharts · next-themes · axios · sonner

**Database:** MongoDB 6+ (local, self-hosted, or MongoDB Atlas)

**Build/Tooling:** Yarn · CRA + craco · Docker · docker-compose

---

## Folder Structure

```
clinic-webApp/
├── backend/                     # FastAPI service
│   ├── server.py                # All routes, models, startup, seed
│   ├── services/
│   │   ├── twilio_service.py    # SMS + WhatsApp
│   │   ├── razorpay_service.py  # Online payments
│   │   └── pdf_service.py       # Invoice + Rx PDF generation
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/                    # React app
│   ├── src/
│   │   ├── App.js
│   │   ├── context/AuthContext.jsx
│   │   ├── layout/DashboardLayout.jsx
│   │   ├── lib/api.js
│   │   ├── pages/               # Landing, Login, Register, Dashboard, …
│   │   └── components/ui/       # shadcn primitives
│   ├── package.json
│   ├── tailwind.config.js
│   ├── Dockerfile
│   ├── nginx.conf               # used by frontend Docker image
│   └── .env.example
├── docs/
│   ├── API.md                   # Every endpoint, request/response examples
│   ├── ARCHITECTURE.md          # System diagrams + auth flow
│   ├── DATABASE.md              # Collections, indexes, backup/restore
│   └── DEPLOYMENT.md            # Vercel · Railway · Render · AWS · Atlas
├── scripts/
│   ├── seed.py                  # Standalone seed runner
│   ├── backup.sh                # mongodump wrapper
│   └── restore.sh               # mongorestore wrapper
├── docker-compose.yml
├── .gitignore
├── .dockerignore
├── LICENSE                      # MIT
└── README.md                    # this file
```

---

## Quick Start (Local)

### Prerequisites
- Python **3.11+**
- Node.js **20+** and **Yarn** (`npm i -g yarn`)
- MongoDB **6+** running locally (or use Atlas)

### 1. Clone and configure
```bash
git clone https://github.com/arshikasingh/clinic-webApp.git
cd clinic-webApp

# backend env
cp backend/.env.example backend/.env
# edit backend/.env — at minimum set JWT_SECRET

# frontend env
cp frontend/.env.example frontend/.env
# REACT_APP_BACKEND_URL defaults to http://localhost:8001
```

### 2. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn server:app --reload --host 0.0.0.0 --port 8001
```

The startup hook auto-seeds the **Demo Clinic** with 4 role accounts + 5 medicines on first run.

### 3. Frontend
```bash
cd frontend
yarn install
yarn start
```

Open <http://localhost:3000>.

---

## Docker Setup

The fastest path: spin up Mongo + backend + frontend with one command.

```bash
docker-compose up --build
```

Services:
- Frontend: <http://localhost:3000>
- Backend:  <http://localhost:8001/api>
- MongoDB:  `mongodb://localhost:27017` (named volume `mongo-data` persists data)

Stop with `docker-compose down`. Remove data with `docker-compose down -v`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGO_URL` | yes | `mongodb://localhost:27017` | Mongo connection string |
| `DB_NAME` | yes | `clinic_saas` | Database name |
| `JWT_SECRET` | yes | — | 64+ char random hex (`openssl rand -hex 32`) |
| `CORS_ORIGINS` | recommended | `*` | Comma-separated frontend origins in production |
| `TWILIO_ACCOUNT_SID` | optional | — | From <https://console.twilio.com> |
| `TWILIO_AUTH_TOKEN` | optional | — | From Twilio console |
| `TWILIO_FROM_NUMBER` | optional | — | SMS-capable number in E.164 format |
| `TWILIO_WHATSAPP_FROM` | optional | `whatsapp:+14155238886` | Twilio WhatsApp sandbox by default |
| `RAZORPAY_KEY_ID` | optional | — | From <https://dashboard.razorpay.com> |
| `RAZORPAY_KEY_SECRET` | optional | — | From Razorpay dashboard |
| `RAZORPAY_WEBHOOK_SECRET` | optional | — | For webhook signature verification |

Optional vars (with empty values) make the corresponding feature inert with a friendly "not configured" hint — no crash.

### Frontend (`frontend/.env`)
| Variable | Required | Description |
|---|---|---|
| `REACT_APP_BACKEND_URL` | yes | Full backend URL (no trailing slash). Local: `http://localhost:8001`. Prod: `https://api.yourclinic.com` |

---

## Demo Accounts

Auto-seeded on first backend startup. All belong to the same demo organization (`demo-clinic`).

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.clinic` | `Admin@123` |
| Doctor | `doctor@demo.clinic` | `Doctor@123` |
| Reception | `reception@demo.clinic` | `Reception@123` |
| Patient | `patient@demo.clinic` | `Patient@123` |

You can also self-register a new clinic at `/register` — it creates an isolated workspace.

---

## API Documentation

Complete reference with payloads in [docs/API.md](docs/API.md). Interactive OpenAPI/Swagger UI is auto-mounted by FastAPI at:

- Swagger: `${BACKEND_URL}/docs`
- ReDoc:   `${BACKEND_URL}/redoc`

All routes are prefixed `/api`. Highlights:

| Group | Method · Path | Roles |
|---|---|---|
| Auth | `POST /api/auth/register` · `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` | public · public · any · any |
| Users | `GET /api/users` · `POST /api/users` · `DELETE /api/users/{id}` | any · admin · admin |
| Patients | `GET /api/patients` · `POST /api/patients` · `GET /api/patients/{id}` · `DELETE /api/patients/{id}` | any · staff · any · admin/reception |
| Appointments | `GET /api/appointments` · `POST /api/appointments` · `PATCH /api/appointments/{id}` | scoped by role |
| Prescriptions | `GET /api/prescriptions` · `POST /api/prescriptions` · `GET /api/prescriptions/{id}/pdf` | scoped |
| Invoices | `GET /api/invoices` · `POST /api/invoices` · `POST /api/invoices/{id}/pay` · `GET /api/invoices/{id}/pdf` · `POST /api/invoices/{id}/payment-link` · `POST /api/invoices/payment-verify` | scoped |
| Medicines | `GET /api/medicines` · `POST /api/medicines` · `DELETE /api/medicines/{id}` | scoped |
| Analytics | `GET /api/analytics/overview` | admin |
| Reminders | `POST /api/reminders/send` | admin/reception/doctor |
| Integrations | `GET /api/integrations/status` | any |

---

## Database

MongoDB collections (created lazily on first write):

`organizations` · `users` · `patients` · `appointments` · `prescriptions` · `medicines` · `invoices` · `reminders` · `tokens` · `counters`

Indexes (declared on startup in `server.py`):
- `users.email` — unique
- `organizations.slug` — unique
- `patients`, `appointments`, `invoices`, `prescriptions` — compound on `(org_id, created_at|scheduled_at)`

Full schema, backup/restore scripts and Atlas connection guide → [docs/DATABASE.md](docs/DATABASE.md).

---

## Production Deployment

Step-by-step guides for each platform: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

- **Vercel** (frontend) + **Railway/Render** (backend + Mongo)
- **Railway** (everything)
- **Render** (everything, including managed Mongo)
- **AWS** (ECS Fargate + DocumentDB / Atlas)
- **MongoDB Atlas** connection guide
- **Self-hosted** via Docker on any VPS

Production checklist:
1. Set strong `JWT_SECRET` (`openssl rand -hex 32`).
2. Set `CORS_ORIGINS` to your real frontend domain — do not leave as `*`.
3. Use MongoDB Atlas (or replica set) — not a standalone Mongo container — for HA.
4. Put backend behind HTTPS (CDN, reverse proxy, or platform-managed TLS).
5. Set Razorpay/Twilio keys via the platform's secrets manager — never commit `.env`.

---

## Architecture

Full diagrams + auth flow in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

```
+-----------+   HTTPS    +----------------+   Motor/async    +------------+
|  React    | ---------> |   FastAPI      | ---------------> |  MongoDB   |
| (Tailwind |            |  /api/*        |                  | (Atlas /   |
| + shadcn) | <--------- |  JWT + RBAC    | <--------------- |  self)     |
+-----------+            |  Multi-tenant  |                  +------------+
                         +-------+--------+
                                 |
        +------------------------+------------------------+
        v                        v                        v
    Twilio                   Razorpay                ReportLab
   (SMS/WA)                 (Payments)                (PDFs)
```

**Multi-tenancy model:** every document carries an `org_id`. Every read/write is scoped by `org_id` extracted from the JWT. There is no shared data between organizations.

---

## Security
- Passwords: bcrypt with salt (cost 12).
- JWT signed with HS256; rotate `JWT_SECRET` to invalidate all sessions.
- Cookies are `httpOnly` and `samesite=lax`; `secure=true` recommended in production (toggle in `server.py:set_auth_cookies`).
- All tenant queries scoped by `org_id` — server enforces, never trusts client.
- Razorpay payment confirmation requires HMAC signature verification before crediting an invoice.
- Webhook endpoint validates `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET`.

---

## License

MIT — see [LICENSE](LICENSE). You may use, modify, distribute, and sell this software commercially. No warranty.

---

## Third-Party Dependencies

Backend Python packages (subset, see `backend/requirements.txt`):
- fastapi, uvicorn — MIT
- motor, pymongo — Apache 2.0
- pyjwt — MIT · bcrypt — Apache 2.0
- reportlab — BSD
- twilio — MIT · razorpay — MIT
- pydantic — MIT

Frontend npm packages (subset, see `frontend/package.json`):
- react · react-dom · react-router-dom — MIT
- @radix-ui/* (shadcn primitives) — MIT
- tailwindcss · class-variance-authority · clsx · tailwind-merge — MIT
- framer-motion — MIT · recharts — MIT
- axios — MIT · sonner — MIT · next-themes — MIT
- lucide-react (icons) — ISC

All dependencies are open-source and permissively licensed. No Emergent SDK, no proprietary runtime.

---

## Support

- Issues: <https://github.com/arshikasingh/clinic-webApp/issues>
- API reference: `/docs` (Swagger UI) on the running backend
