# DVPPL Season 5

T10 village cricket live scoring and tournament portal built with Vite, React, TypeScript, Tailwind CSS, Framer Motion, Firebase Auth (Google Sign-In), and a FastAPI + MongoDB backend with Server-Sent Events (SSE).

## Frontend Local Development

```bash
npm install
npm run dev
```

Frontend tests and production build:

```bash
npm run test
npm run build
```

## Backend Server (`server/`)

1. **Create & activate Python virtual environment**
   ```bash
   cd server
   python -m venv .venv
   # Windows PowerShell:
   .\.venv\Scripts\Activate.ps1
   # macOS/Linux:
   # source .venv/bin/activate
   pip install -r requirements.txt
   ```

2. **Configure `server/.env`** (copy from `server/.env.example`):
   ```env
   MONGODB_URI=mongodb+srv://<username>:<url-encoded-password>@<cluster>.mongodb.net/?retryWrites=true&w=majority
   MONGODB_DB=dvppl
   FIREBASE_PROJECT_ID=dvppl-d6eb7
   FIREBASE_SERVICE_ACCOUNT_JSON=
   ALLOWED_EMAILS=YOUR_EMAIL@gmail.com,MAIN_SCORER@gmail.com,BACKUP_SCORER@gmail.com
   CORS_ORIGINS=http://localhost:5173
   ```
   - `FIREBASE_SERVICE_ACCOUNT_JSON` accepts **either** the raw single-line JSON string (ideal for Docker/PaaS hosting) **or** a path to a `.json` key file (never commit the key file).

3. **Run the server locally with uvicorn**
   ```bash
   cd server
   uvicorn app.main:app --reload --port 8001
   ```

4. **Run server tests**
   ```bash
   cd server
   pytest -v
   ```

5. **Run server with Docker**
   ```bash
   cd server
   docker build -t dvppl-api .
   docker run --rm -p 8000:8000 --env-file .env dvppl-api
   ```

---

## Production Deployment Checklist

### 1. MongoDB Atlas Setup & Network Access
1. Create a free M0 cluster in [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user with **Read and write to any database** (or read/write access to database `dvppl`). URL-encode any special characters in the password (`@`, `#`, `$`, `:`).
3. Under **Security -> Network Access**, add your backend host's static outbound IP(s), or temporarily `0.0.0.0/0` if deploying on dynamic-IP PaaS hosts (Render, Railway, Fly.io, Cloud Run).
4. Indexes on `matches.status`, `matches.startsAt`, `matches.id`, `teams.id`, `player_history.playerId`, and `match_summaries.matchId` are created automatically on server startup.

### 2. Deploy the FastAPI Server (`server/`)
Deploy using `server/Dockerfile` on Render, Railway, Fly.io, or Google Cloud Run:
- **Root directory:** `server`
- **Container / Start command:** uses `server/Dockerfile` (`uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1 --proxy-headers --forwarded-allow-ips='*'`)
- **Important:** Keep **1 instance / 1 worker** (`--workers 1`) because real-time SSE pub/sub is in-process; multiple workers would isolate SSE subscribers from scoring writes.
- **Health check path:** `/health` (returns HTTP `200` when MongoDB responds to `ping`, or HTTP `503` if MongoDB is unreachable).
- **Backend Environment Variables:**
  - `MONGODB_URI`: MongoDB Atlas connection string
  - `MONGODB_DB`: `dvppl`
  - `FIREBASE_PROJECT_ID`: `dvppl-d6eb7`
  - `FIREBASE_SERVICE_ACCOUNT_JSON`: Paste the entire single-line Firebase service account JSON string from Firebase Console -> **Project Settings -> Service accounts -> Generate new private key**
  - `ALLOWED_EMAILS`: Comma-separated allowlist of scorer Google emails (must match `src/config/allowedScorers.ts` for UI hints)
  - `CORS_ORIGINS`: Comma-separated frontend origins, e.g. `https://dvp-live-score.buzz,https://www.dvp-live-score.buzz,https://dvp-crick-live-score.vercel.app`

### 3. Deploy the Frontend to Vercel
Import the repository root in Vercel (Vite preset):
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** `vercel.json` rewrites extensionless routes (including `/overlay` and `/overlay/:matchId`) to `/index.html` without intercepting static assets (`/assets/*`, `/logo.webp`, etc.).
- **Vercel Environment Variables** (**Project Settings -> Environment Variables**):
  - `VITE_API_URL`: Public URL of your deployed FastAPI server (e.g. `https://dvppl-api.onrender.com`, no trailing slash)
  - `VITE_PUBLIC_SITE_URL`: Canonical frontend URL used when copying OBS/YouTube overlay & share links (`https://dvp-live-score.buzz`)
  - `VITE_FIREBASE_API_KEY`
  - `VITE_FIREBASE_AUTH_DOMAIN`
  - `VITE_FIREBASE_PROJECT_ID`
  - `VITE_FIREBASE_STORAGE_BUCKET`
  - `VITE_FIREBASE_MESSAGING_SENDER_ID`
  - `VITE_FIREBASE_APP_ID`

### 4. Wire Domains in Firebase & CORS
1. In **Firebase Console -> Authentication -> Sign-in method**, confirm **Google** is enabled.
2. In **Firebase Console -> Authentication -> Settings -> Authorized domains**, add every production domain:
   - Custom domain: `dvp-live-score.buzz` and `www.dvp-live-score.buzz`
   - Vercel domain: `dvp-crick-live-score.vercel.app`
3. Confirm those exact `https://...` origins are included in the backend `CORS_ORIGINS` environment variable (and redeploy/restart the backend if updated).

### 5. Production Smoke Test List
1. **Backend health:** Open `https://<your-api>/health` -> expects HTTP `200` and `{"status":"ok","database":"ok"}`.
2. **Public read API:** Open `https://<your-api>/api/matches` -> expects HTTP `200` and JSON array (empty `[]` before seeding).
3. **SSE streaming & proxy headers:** Verify `curl -iN https://<your-api>/api/stream/matches` returns `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`, initial `event: init`, and `: heartbeat` frames every 15s without proxy buffering.
4. **Admin login & seed:** Visit `https://<your-site>/admin`, sign in with an allowlisted Google account, verify a non-allowlisted account receives `403`, and click **Load sample data** if the database is empty.
5. **Live scoring + SSE sync:** Score a ball in `/scorer` on mobile and confirm `/` updates live without refreshing. Disconnect network briefly, record a ball, verify `"N balls waiting to sync"` clears on reconnect.
6. **OBS / YouTube overlay:** Open `https://<your-site>/overlay` and `https://<your-site>/overlay?compact=1&sponsor=0` in a clean browser/OBS Browser Source (1920x1080) -> confirm transparent background, zero scrollbars, and live score updates.
