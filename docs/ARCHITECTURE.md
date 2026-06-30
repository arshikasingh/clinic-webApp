# Architecture

## High-level system

```
                              Browser (React SPA)
                          ┌──────────────────────┐
                          │  shadcn/ui + Tailwind │
                          │  AuthContext + axios  │
                          └──────────┬───────────┘
                                     │  HTTPS + JWT (httpOnly cookie / Bearer)
                                     ▼
                          ┌──────────────────────┐
                          │   FastAPI  /api/*    │
                          │   ─ JWT auth         │
                          │   ─ RBAC dependency  │
                          │   ─ Tenant scoping   │
                          └──┬───────────┬───────┘
                  Motor/async │           │ SDKs
                              ▼           ▼
                    ┌──────────────┐  ┌────────────────────┐
                    │   MongoDB    │  │ Twilio · Razorpay  │
                    │ org_id-      │  │ ReportLab (in-proc)│
                    │ scoped docs  │  │                    │
                    └──────────────┘  └────────────────────┘
```

Every backend request flows through:
1. **CORS** (allowed origins from `CORS_ORIGINS`).
2. **Auth dependency** `get_current_user` — reads `access_token` cookie OR `Authorization: Bearer`, decodes the JWT, fetches the user from Mongo.
3. **Role dependency** `require_roles("admin", "doctor", …)` — selectively gates endpoints.
4. **Tenant filter** — every query includes `{"org_id": user["org_id"]}`, no exceptions.

---

## Multi-tenancy model

Single database, **shared collections, document-level tenant key**. Every document has:
```
{ id: <uuid>, org_id: <uuid>, ... }
```
- New clinic signup creates a fresh `organizations` doc + admin `users` doc, both stamped with the new `org_id`.
- Every read/write query in the server is scoped by `org_id` from the JWT — there is no codepath that joins or returns cross-tenant data.
- This model trades a small storage overhead for huge operational simplicity (no per-tenant Mongo cluster, no per-tenant DB to provision).

### Why not one DB per tenant?
Per-tenant DB scales better for **very** large customers but requires admin tooling, connection pool management, and per-tenant migrations. For SMB clinics, document-scoping is the right default; we can shard by `org_id` later if needed.

---

## Authentication flow

```
   ┌──────────┐   POST /api/auth/login           ┌──────────────┐
   │  Login   │ ──────────────────────────────▶ │   FastAPI    │
   │  form    │   { email, password }            │              │
   └──────────┘                                  │  bcrypt.check│
        ▲                                        │  jwt.encode  │
        │   Set-Cookie: access_token (12h)       │  Set cookies │
        │   Set-Cookie: refresh_token (7d)       │              │
        │   Body: { user, organization,          └──────────────┘
        │           access_token }
        │
        │   Subsequent requests:
        │   ─ cookie sent automatically (same domain)
        │   ─ OR Authorization: Bearer <access_token>  (cross-domain fallback)
```

Token claims:
```json
{ "sub": "<user_id>", "org_id": "<org_id>", "role": "admin|doctor|reception|patient", "type": "access|refresh", "exp": 1735… }
```

Why both cookie **and** Bearer header?
- Cookie path is the secure default (httpOnly → JS can't read it → XSS-resistant).
- When the frontend is hosted on a different origin than the backend (e.g. Vercel frontend + Railway backend), third-party cookies are unreliable. The fallback Bearer header from `localStorage` keeps it working.

Logout simply clears both cookies; client also clears `localStorage.access_token`.

---

## Role-based access (RBAC)

| Role | Can | Cannot |
|---|---|---|
| **admin** | Everything in their org. Manage staff. View analytics. | Cross-tenant access. |
| **doctor** | See own queue, write prescriptions, view patients, manage medicines. | Manage invoices or staff. |
| **reception** | Register patients, book appointments, create invoices, record payments. | Write prescriptions or see analytics. |
| **patient** | View own appointments, prescriptions, invoices. | Anyone else's data. Any create/update. |

Implementation: `require_roles(*roles)` dependency on each route. The sidebar in `DashboardLayout.jsx` filters the `NAV` array against `user.role` so a doctor literally never sees a Staff link to even try to click. UI gating is convenience; the server is the source of truth.

---

## Data model

See [docs/DATABASE.md](DATABASE.md). The short version:

```
organizations 1───∞ users
              1───∞ patients ──────┐
                                  ∞
              1───∞ appointments  ────── patient + doctor refs (ids)
              1───∞ prescriptions ────── patient + doctor refs
              1───∞ invoices ────────── patient ref (+ optional appointment ref)
              1───∞ medicines
              1───∞ reminders
counters (per org per key: invoice number, ...)
tokens (per org per date: token sequence)
```

`tokens` and `counters` are tiny "auto-increment" collections — Mongo's `findOneAndUpdate({…}, {$inc:{seq:1}}, upsert:true)` is the atomic counter primitive.

---

## Integrations

### Twilio (SMS + WhatsApp)
Stateless. `services/twilio_service.py` constructs a `twilio.rest.Client(sid, token)` on each call. If env vars are empty, the helpers short-circuit to `{ok: false, reason: "not_configured", hint: "…"}` and the API surfaces that as a 400 with a friendly toast on the UI. Zero crashes when unconfigured.

### Razorpay
`services/razorpay_service.py` creates orders for the outstanding invoice balance and verifies signatures on completion. The actual checkout UI runs in the browser via `https://checkout.razorpay.com/v1/checkout.js`. After the customer pays, the browser POSTs `{razorpay_order_id, razorpay_payment_id, razorpay_signature}` to `/api/invoices/payment-verify`; the server uses `client.utility.verify_payment_signature()` (HMAC-SHA256) to confirm authenticity before crediting the invoice. Optional `RAZORPAY_WEBHOOK_SECRET` can be wired to a `/webhook` route for asynchronous confirmation.

### PDF (ReportLab)
Fully in-process. `services/pdf_service.py` builds A4 PDFs with branded headers and renders them as bytes streamed via FastAPI's `Response(media_type="application/pdf")`. No external service, no key.

---

## Deployment topology (recommended)

```
                          ┌─────────────────────────┐
                          │  CDN / TLS-terminating  │
                          │  edge (Vercel/Cloudflare)│
                          └────────┬────────────────┘
            api.yourclinic.com     │ app.yourclinic.com
                 │                  ▼
                 │             Static React build
                 ▼
   ┌─────────────────────────┐
   │  FastAPI on Railway /   │ ── env vars from platform secrets manager
   │  Render / ECS / Fly     │ ── horizontal autoscaling (stateless)
   └──────────┬──────────────┘
              │ Motor (TLS)
              ▼
   ┌─────────────────────────┐
   │  MongoDB Atlas (M10+)   │ ── 3-node replica set, daily snapshots,
   │  Network peering / IP   │    point-in-time recovery
   │  allowlist              │
   └─────────────────────────┘
```

Stateless backend = easy horizontal scaling. The only stateful component is Mongo; offload that to Atlas in production.
