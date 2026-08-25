# Phase 0 — Isolation & Rebrand   ✅ (done 2026-07-22)

**Goal:** the pharmacy app runs standalone and cannot collide with the clinic app's local
databases, port, CouchDB sync targets, or installer identity.

## Tasks
- [x] `server/db/config.js` — local DB folder `clinic-management-system` → `pharmacy-management-system` (win32 + linux).
- [x] `server/.env` + `.env.example` — `PORT=8200`, `SERVER=http://localhost:8200`, strong `JWT_SECRET`, `COUCH_DB_URI=` blank (local-only).
- [x] `main.js` (desktop) — `SERVER_PORT` default → `8200`; electron-store path → `pharmacy-management-system-desktop`.
- [x] `package.json` (desktop + client) — name / appId (`com.logicexer.pharmacypos[client]`) / productName (`Pharmacy POS`).
- [x] `interface/src/conf/AuthServer.js`, `AdminLogin.jsx`, `StaffLogin.jsx` (both apps) — `:8000` → `:8200`.
- [x] `interface/index.html` titles → Pharmacy POS / Client.
- [x] Verified: no `:8000` refs remain in JS/JSX/HTML.
- [ ] **Runtime acceptance (OPEN):** `npm install` + electron launch not yet run — node_modules were excluded from the fork.

## Acceptance
Launch pharmacy + clinic on the same PC simultaneously — both run, different ports,
`%APPDATA%\pharmacy-management-system\...` exists and is independent. **← still to verify at runtime.**

## Remaining
- Install deps in `pharmacy-management-desktop` (+ `server`, `interface`) and confirm the app boots on `:8200`.
- Deferred (by design, not blockers): ~100 `clinic*` label/key refs — "Clinic Operations" nav label → Phase 1;
  `clinicName/clinicLocation/clinicContactNumber` settings keys → Phase 6.
