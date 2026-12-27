# Krikbuzz Live

A real-time, mobile-first cricket match centre with AI commentary, grounded match Q&A, over predictions, live leaderboard, moderated fan chat, offline PWA scorecard, wicket push notifications, and voice "Ask the match".

- **Live App (Frontend):** https://krikbuzz-live-webapp.vercel.app/
- **Live Match Center (`demo`):** https://krikbuzz-live-webapp.vercel.app/matches/demo
- **Live API Base URL (Backend):** https://krikbuzz-live-m4p5.onrender.com (Health check: [`/api/health`](https://krikbuzz-live-m4p5.onrender.com/api/health))
- **Live WebSocket Endpoint:** `wss://krikbuzz-live-m4p5.onrender.com/ws?matchId=demo&since=0` *(connect via client, `wscat`, or automated tests — not a browser page)*
- **Architecture, diagrams & trade-offs:** see [ARCHITECTURE.md](./ARCHITECTURE.md)

> **Note:** Render's free tier sleeps after 15 minutes of inactivity — the first request after idle takes ~30–50s to wake up.

---

## Quick Start (Local)

### 1. Environment Examples
- Backend template: [`server/.env.example`](./server/.env.example) (`PORT`, `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `AUTO_SIM_DEMO`)
- Frontend template: [`client/.env.example`](./client/.env.example) (`VITE_API_URL`, `VITE_WS_URL`)

### 2. Backend (`server/`)
```powershell
cd server
copy .env.example .env
# Fill in MONGO_URI, JWT_SECRET, and GEMINI_API_KEY
npm.cmd install
npm.cmd start
```
Starts Express on `http://localhost:5000`, raw WebSockets at `ws://localhost:5000/ws`, seeds `matchId: 'demo'`, and auto-starts the always-live looping simulator (`AUTO_SIM_DEMO=true`, 1 ball / 3s).

### 3. Frontend (`client/`)
```powershell
cd client
copy .env.example .env
npm.cmd install
npm.cmd run dev
```
Open **`http://localhost:5173`**.

---

## Test Logins

Seed demo `fan` and `admin` accounts locally (or against your Atlas DB) with:
```powershell
cd server
npm.cmd run seed:users
```

| Role | Email | Password | Access |
| --- | --- | --- | --- |
| `fan` | `fan@krikbuzz.live` | `FanPass123!` | Watch live, predict overs, chat, Ask AI, leaderboard |
| `admin` | `admin@krikbuzz.live` | `AdminPass123!` | All fan features + `/admin` Match Studio & `/simulate` API |

> **Security note:** Public `POST /api/auth/signup` **always** creates a `fan` account (ignoring any client-supplied `role`) so nobody can self-promote to admin. Override credentials via `TEST_FAN_EMAIL` / `TEST_FAN_PASSWORD` / `TEST_ADMIN_EMAIL` / `TEST_ADMIN_PASSWORD` in `.env` before running `seed:users` in production.

---

## Feature Status

| Requirement | Status | Notes |
| --- | --- | --- |
| **M1** Auth & roles (`fan` / `admin`) | Done | JWT Bearer auth, server-side `requireRole('admin')`, `401`/`403` enforced |
| **M2** Live feed & scorecard | Done | Monotonic `seq`, runs, wickets, legal-ball overs, CRR, `round`-isolated T20 loops |
| **M3** Realtime WS + replay | Done | Raw `ws` on `/ws?matchId=<id>&since=<seq>`; ordered replay buffer before live; 50-client test passed (`4–6ms` spread, `209–278ms` steady e2e) |
| **M4** Predictions & leaderboard | Done | Buckets `0-5`, `6-10`, `11+`; locked on over start (`400`), duplicate blocked (`409`), scored `10` exact / `3` adjacent / `0` other, live `leaderboard_update` WS event |
| **M5** Fan chat | Done | Realtime WS broadcast, `5 messages / 10s` rate limit (`429`), Gemini moderation blocking abuse (`422`) |
| **M6(a)** AI ball commentary | Done | Non-blocking background Gemini call strictly from ball data, patched via `{ type: "commentary" }` |
| **M6(b)** "Ask the match" | Done | Deterministic stats in `matchStats.js` + strict Gemini grounding; refuses out-of-scope questions |
| **M7** Product quality | Done | Mobile-first responsive UI (colorful light palette + dark toggle), crisp SVG country flags, 11-player striped cricket field, loading/empty/error states, skip link, `:focus-visible`, `aria-live` |
| **G1** Redis pub/sub (2 WS nodes) | Skipped | Optional; intentionally excluded (documented in `ARCHITECTURE.md`) |
| **G2** AI innings summary (3 highlights) | Done | Auto-generated & persisted on innings 1 & 2 end, broadcast via `{ type: "innings_summary" }` |
| **Bonus 1** Wicket push notifications | Done | Browser/SW `showNotification()` toggle on live wickets (skips replay) |
| **Bonus 2** Offline PWA scorecard | Done | `manifest.webmanifest`, `icon.svg`, `sw.js` network-first cache + `localStorage` `{ round, balls }` |
| **Bonus 3** Voice "Ask the match" | Done | Web Speech API mic input + `speechSynthesis` Read Aloud |

---

## Required API & WebSocket Contract

| Endpoint / Channel | Auth | Behavior |
| --- | --- | --- |
| `GET /api/health` | Public | `{ "status": "ok", "db": "connected", ... }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` → `201 { token, user }` (forced `role: "fan"`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `200 { token, user }` |
| `GET /api/matches` | Public | `{ matches: [...] }` (includes always-live `demo` & `inningsSummaries`) |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` ordered ascending where `seq > since` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | JSON `{ "type": "ball", "seq": <int>, ... }` (+ `commentary`, `chat`, `leaderboard_update`, `innings_summary`, `match_loop`) |
| `POST /api/matches/:id/predictions` | Bearer JWT | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | Public | `{ leaderboard: [...] }` sorted by `totalPoints` desc |
| `POST /api/matches/:id/chat` | Bearer JWT | `{ text }` → `201`; `429` (>5/10s); `422` (abuse blocked) |
| `POST /api/matches/:id/ask` | Public | `{ question }` → `{ answered, answer, source, summary }` |
| `POST /api/matches/:id/simulate` | Admin only | `{ action: "start" \| "stop" \| "ball" }` (`403` for fans) |

---

## Testing & Verification

```powershell
cd server
npm.cmd test           # Unit & contract tests (node --test)
npm.cmd run verify:m   # End-to-end M1-M7 suite against live server + Atlas + Gemini
npm.cmd run test:load  # 50 concurrent WS clients (<1s) + reconnect replay test
npm.cmd run reset:demo # Reset demo match to clean Round 1 (0/0)
```

```powershell
cd client
npm.cmd run build      # Production Vite + PWA bundle
```

---

## AI Usage Log

This project uses AI in **two** places:

1. **Runtime AI features (`@google/genai`, `gemini-3.5-flash-lite`):**
   - **Live ball commentary:** asynchronous, data-grounded 1-line commentary with deterministic fallback.
   - **Chat moderation:** JSON `{ allowed, reason }` filter blocking harassment/abuse with HTTP `422` (timeout/local blocklist fallback).
   - **"Ask the match":** formats answers exclusively from pre-computed deterministic stats JSON (`matchStats.js`), refusing questions the stored data cannot answer.
   - **Innings summaries (G2):** 1-sentence summary + 3 highlights generated when innings 1 or 2 ends.
2. **Development assistance (Antigravity):**
   - Assisted with scaffolding Express/Mongoose models, raw `ws` replay hub, simulator engine, unit/load test scripts, Vite/React mobile-first UI redesign (country flags, 11-player striped field, Coolors light/dark themes, PWA assets), and debugging/fixing issues caught during review (`mongodb+srv` Windows loopback DNS fallback, Gemini model deprecation `2.5-flash` → `3.5-flash-lite`, non-blocking commentary, `11+` prediction bucket contract, `round` isolation for looping `demo` match, and stale `localStorage` ball cache merging).
   - Every change was verified via automated tests (`node --test`, `verify-m1-m7.js`, `loadtest-50ws.js`, `verify-g2.js`, and `vite build`).

---

## Deployment (Public Live Link)

1. **MongoDB Atlas:** Network Access → allow `0.0.0.0/0`.
2. **Backend (`server/`) on Render:** Root directory `server`, Build `npm install`, Start `npm start`. Set env vars: `MONGO_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `AUTO_SIM_DEMO=true`.
3. **Frontend (`client/`) on Vercel:** Root directory `client`, Build `npm run build`, Output `dist`. Set env vars: `VITE_API_URL=https://<render-host>`, `VITE_WS_URL=wss://<render-host>/ws`. (`client/vercel.json` handles SPA route rewrites on refresh.)
4. **Verify incognito:** open the Vercel URL in an incognito window — `demo` updates automatically, signup works, and refreshing `/matches/demo` loads cleanly.
