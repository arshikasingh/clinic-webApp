# Deployment Guide

This app has two deployable units:
- **Backend** — a stateless Python service (`backend/`). Runs on any platform that can run a Python web app.
- **Frontend** — a static React build (`frontend/build/`). Runs on any static host or CDN.

Plus a **MongoDB** instance — Atlas recommended for production.

Pick a combo below.

---

## 1. Vercel (frontend) + Railway (backend + Mongo)

The fastest "real" hosting combo. Free tiers are usable for early customers.

### Backend on Railway
1. Sign in at <https://railway.app> and click **New Project → Deploy from GitHub repo** → pick `arshikasingh/clinic-webApp`.
2. Set **Root Directory** = `backend`.
3. **Variables** tab → add:
   ```
   MONGO_URL  = <your Atlas SRV string>      # see DATABASE.md
   DB_NAME    = clinic_saas
   JWT_SECRET = <openssl rand -hex 32>
   CORS_ORIGINS = https://your-frontend.vercel.app
   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER, TWILIO_WHATSAPP_FROM   # optional
   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET                    # optional
   ```
4. **Settings → Deploy** → Start Command:
   ```
   uvicorn server:app --host 0.0.0.0 --port $PORT
   ```
5. Click **Generate Domain** to get a public URL like `clinic-api-production.up.railway.app`.

### Frontend on Vercel
1. Sign in at <https://vercel.com> → **Import Git Repository** → pick the same repo.
2. **Root Directory** = `frontend`.
3. **Framework Preset** = "Create React App" (auto-detected). **Build command** = `yarn build`. **Output Directory** = `build`.
4. **Environment Variables**:
   ```
   REACT_APP_BACKEND_URL = https://clinic-api-production.up.railway.app
   ```
5. Deploy. After it's live, go back to Railway and update `CORS_ORIGINS` to the Vercel URL.

### MongoDB
Use **MongoDB Atlas** — see `docs/DATABASE.md` for the exact steps. Paste its SRV string into `MONGO_URL` on Railway.

---

## 2. Railway (everything)

If you want one bill and one dashboard. Railway can host Mongo too (single-node, fine for dev/staging).

1. **New Project** → add three services:
   - **Backend** (GitHub repo, root `backend/`) — same env vars as above.
   - **Frontend** (GitHub repo, root `frontend/`) — Railway auto-detects CRA; set `REACT_APP_BACKEND_URL` build-time env to the backend URL.
   - **MongoDB** (Railway plugin, click "+ New" → "Database" → "Mongo"). Copy the connection URL into the backend's `MONGO_URL`.

For production, still prefer **Atlas** over Railway-hosted Mongo (HA replica set, snapshots, point-in-time restore).

---

## 3. Render (everything)

Render's "blueprints" + managed Postgres/Mongo make this very plug-and-play.

### Backend (Web Service)
- **Build Command**: `pip install -r requirements.txt`
- **Start Command**: `uvicorn server:app --host 0.0.0.0 --port $PORT`
- **Root Directory**: `backend`
- Set the same env vars as the Railway section.

### Frontend (Static Site)
- **Build Command**: `yarn install && yarn build`
- **Publish Directory**: `frontend/build`
- **Environment**: set `REACT_APP_BACKEND_URL` (build-time).
- Under **Redirects/Rewrites** add: `/* → /index.html (200)` for SPA routing.

### MongoDB
Use Atlas. Render also has a managed Mongo option but it is community-tier; Atlas is more battle-tested.

---

## 4. AWS

### Option A — ECS Fargate + Atlas
1. **Build & push images**:
   ```bash
   aws ecr create-repository --repository-name clinic-backend
   aws ecr create-repository --repository-name clinic-frontend
   docker build -t clinic-backend ./backend
   docker build -t clinic-frontend --build-arg REACT_APP_BACKEND_URL=https://api.yourclinic.com ./frontend
   # tag + push to ECR
   ```
2. **ECS task definitions**:
   - Backend: 0.5 vCPU / 1 GB. Port 8001. Inject env vars from **AWS Secrets Manager** (Mongo URI, JWT secret, Twilio, Razorpay).
   - Frontend: 0.25 vCPU / 0.5 GB. Port 80.
3. **Application Load Balancer** in front:
   - Listener 443 → target group `clinic-frontend:80` (default).
   - Listener 443 → target group `clinic-backend:8001` for path `/api/*`. (Alternatively, host `api.yourclinic.com` as a separate hostname.)
4. **ACM** certificate for `*.yourclinic.com`. **Route 53** records for `app` and `api`.
5. **Atlas peering** to the VPC (optional, cleaner) or `0.0.0.0/0` allowlist + strong creds.

### Option B — Amplify (frontend) + Lambda (backend via Mangum)
Doable but adds a Mangum adapter and cold-start latency. Stick with Fargate or App Runner unless you have a strong serverless reason.

### Option C — App Runner
Easier than Fargate. Point App Runner at your ECR images, set env vars in the console, done. Same env-var list as above.

---

## 5. Self-hosted via Docker

Any VPS with Docker installed:
```bash
git clone https://github.com/arshikasingh/clinic-webApp.git
cd clinic-webApp
cp backend/.env.example backend/.env  # edit
docker-compose up -d --build
```
Front this with Caddy or Nginx for TLS:
```caddy
app.yourclinic.com {
    reverse_proxy localhost:3000
}
api.yourclinic.com {
    reverse_proxy localhost:8001
}
```
Caddy auto-provisions Let's Encrypt certs.

---

## Post-deploy checklist
- [ ] `JWT_SECRET` is a real 64-char hex, not the example value.
- [ ] `CORS_ORIGINS` lists only your real domains (no `*`).
- [ ] Backend cookies use `secure=true` (toggle in `server.py:set_auth_cookies`) — required when frontend is HTTPS.
- [ ] Atlas IP allowlist is tight, or VPC peering is in place.
- [ ] Daily backups configured (Atlas snapshots or cron `scripts/backup.sh`).
- [ ] Frontend `REACT_APP_BACKEND_URL` points to the HTTPS API domain (no trailing slash).
- [ ] Razorpay live keys + webhook secret are set if accepting real money (test with `rzp_test_*` first).
- [ ] Twilio "From" numbers are A2P-registered (US) and WhatsApp sender is approved out of sandbox.
- [ ] Admin password rotated from the default seeded `Admin@123`.
- [ ] Health probe configured: `GET /api/` → `200 {"status":"ok"}`.

---

## Common errors

| Symptom | Likely cause |
|---|---|
| `CORS error` in browser console | `CORS_ORIGINS` doesn't include the exact frontend origin (scheme + host + port). |
| Login works locally, fails in production | Cookies blocked because `secure=true` is required over HTTPS but backend served HTTP. Or cross-origin and `samesite` isn't `none`. The Bearer-token fallback handles this — make sure the frontend sends `Authorization: Bearer` (the included `api.js` does it automatically when `localStorage.access_token` is set). |
| `MongoServerSelectionError: connect ECONNREFUSED` | Atlas IP allowlist hasn't been updated for the platform's egress IPs. Either narrow to known IPs or set `0.0.0.0/0` temporarily. |
| Razorpay 400 `BAD_REQUEST_ERROR` | Keys are from a different account than the one you registered the webhook in, or you're using `rzp_live_*` keys before going live. |
| Twilio 21408/21610 errors | Recipient hasn't joined the WhatsApp sandbox (test mode), or the SMS "From" number isn't enabled for the destination country. |
