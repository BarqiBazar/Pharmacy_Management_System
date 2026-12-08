# CLAUDE.md — Pharmacy POS

Windows desktop **Pharmacy / Medical Store POS**, forked from the Logicexer Clinic Management System.
Sells medicines by brand/generic with **batch + expiry** tracking, barcode/QR, supplier purchasing,
cart/checkout, refunds, expenses and reports — over a LAN, offline-first.

## Read first
**`development-utils/Phases.md`** — the ordered build plan (Phase 0 isolation → Phase 8 installers) with
per-phase goals, files, and acceptance criteria. Follow it in order; keep the app runnable after each phase.

## Stack
Electron · React 18 + Vite · PrimeReact 10 · TailwindCSS · Express · PouchDB (local) ⇄ CouchDB (sync) · JWT auth.

## Layout
```
Pharmacy POS/
├── pharmacy-management-desktop/          ← server/admin app (holds the DB)
│   ├── server/       # Express + PouchDB: controllers / routes / designDocs / utils
│   ├── interface/    # React feature-modules: features/{name}/{api,components,hooks}
│   ├── development-utils/   # Phases.md (+ Memory.md as you build)
│   └── main.js  preload.js  package.json
└── pharmacy-management-desktop-client/   ← thin reception/counter client (UI over LAN)
```

## Hard rules
- **Multi-tenant scope every query:** `key = role === "admin" ? user._id : user.adminId`.
- **Record-only billing** — no payment gateway. Methods: `cash | bank_transfer | digital_wallet`.
- **Match existing patterns** — new entity = `controller + route + designDoc` (server) and
  `feature/{api,components,hooks}` (interface). Reuse `apiClient` and the permission check `hasPermission`.
- Prefer **DB-side pagination/filtering** (CouchDB design-doc views) over fetch-all-then-filter.
- **Isolation (Phase 0, non-negotiable):** local DB folder is `pharmacy-management-system` (NOT
  `clinic-management-system`), `PORT=8200`, and a **separate CouchDB db-set** — or this app shares the
  clinic's data. See `server/db/config.js` and `server/.env`.
- Do **not** modify the sibling `Imran clinic POS/` or `Hospital Management System/` projects.

## Run / setup
```
# in pharmacy-management-desktop/
npm install && (cd server && npm install) && (cd interface && npm install)
cp server/.env.example server/.env     # set JWT_SECRET, PORT=8200 (Cloud Sync is set in the app)
npm run build-interface && npm run start
npm test                               # server test suite
```
Client app: `npm install && (cd interface && npm install)`, then `npm run build-interface && npm run start`.
