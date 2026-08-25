# Pharmacy POS — Build Memory / Progress Log

Running log of what's been done. Update as phases complete (see `Phases.md`).

## Phase 0 — Isolation & Rebrand ✅ (done 2026-07-22)

Forked from `Imran clinic POS/clinic-management-desktop` (+ client). Made the app run standalone with
**no data/port/identity collision** with the clinic app.

**Isolation (functional):**
- `server/db/config.js` — local PouchDB folder `clinic-management-system` → **`pharmacy-management-system`** (win32 + linux paths).
- `server/.env` created — `PORT=8200`, `SERVER=http://localhost:8200`, random `JWT_SECRET`, `COUCH_DB_URI=` (blank → local-only, no cloud sync yet). `.env.example` updated to match.
- `main.js` (desktop) — `SERVER_PORT` default `8000` → **`8200`** (authoritative; main.js overrides server .env at line ~321). electron-store state path → `pharmacy-management-system-desktop`.
- `interface/src/conf/AuthServer.js` (both apps) — fallback base `:8000` → `:8200`.
- `interface/src/pages/auth/AdminLogin.jsx` (both) — login base URL + error strings `:8000` → `:8200`.
- `interface/src/pages/auth/StaffLogin.jsx` (both) — LAN server placeholder examples `:8000` → `:8200`.
- Client `main.js` electron-store path → `pharmacy-management-system-client`.

**Identity / branding:**
- `package.json` (desktop): name `pharmacy-management-system`, version `1.0.0`, appId `com.logicexer.pharmacypos`, productName `Pharmacy POS`, nsis shortcut `Pharmacy POS`.
- `package.json` (client): name `pharmacy-management-system-client`, appId `com.logicexer.pharmacyposclient`, productName `Pharmacy POS Client`.
- `interface/index.html` titles → `Pharmacy POS` / `Pharmacy POS Client`. interface `package.json` names updated.

**Verified:** no `:8000` refs remain in JS/JSX/HTML. Separate DB path, port, app identity, and electron-store path confirmed.

**Not yet run:** `node_modules` were excluded from the fork, so runtime launch (npm install + electron) is unverified — that's the acceptance step still pending.

**Deferred to later phases (intentionally):**
- ~100 `clinic*` references remain: the Navbar "Clinic Operations" group label (→ Phase 1, trim clinical surface) and the settings data-keys `clinicName/clinicLocation/clinicContactNumber` used in ReportHeader/SettingsForm/settingApi (→ Phase 6, branding). These are labels/keys, not isolation blockers.

## Phase 1 — Trim the clinical surface ◐ (code complete 2026-07-24, awaiting runtime verify)

Hid the pure-clinic modules and repurposed Patients → Customers. Hide-don't-delete: routes and
feature folders stay for future verticals; only nav entries + visible labels changed.

- `interface/src/components/Navbar.jsx` — removed the "Clinic Operations" group (Doctors/Diseases/
  Appointments/Procedures nav entries gone). Added a **"Customers"** group (single Customer menu →
  `/patient/create`, `/patients`), ordered after Inventory. Logo fallback text `Clinic` → `Pharmacy`.
- `interface/src/features/patients/components/PatientsDataTable.jsx` — title "Patients"→"Customers",
  "Patient's Count"→"Customers Count", columns Customer ID / Name / Phone Number, error toast wording;
  **removed the clinical "View Appointments" row action** (dialog/handler left mounted but unreachable).
- `interface/src/pages/patients/create.jsx` — heading "Add Patient" → "Add Customer".

**Left intentionally:** route defs + `features/{appointments,doctors,diseases,procedures}` untouched;
`getPlural` map still lists clinical words (harmless lookup); unused `ViewAppointmentsDialog` import remains.

**Open:** runtime verify — deps not installed (`interface/node_modules` missing), so `npm run
build-interface` + nav check not yet run. Backend `patients.*` permission keys unchanged.

## Phase 2 — Pharmacy product model ◐ (code complete 2026-07-24, awaiting runtime verify)

**Reuse-first decision:** existing product fields already map to pharmacy needs — `formula` = Generic
Name, `company` = Manufacturer, `shelfNumber` = Rack/Shelf. Reused + relabeled those; added only the
3 missing fields: **`strength`**, **`dosageForm`**, **`scheduleFlag`** (Rx / prescription-required).

- `server/controllers/product.controller.js` — added the 3 fields to `createProduct`, `editProduct`,
  and CSV `importCSVProducts`; added `strength` (and safe `?.`) to the `getProducts` search filter
  (generic search via `formula` already worked).
- `interface/.../ProductForm.jsx` — new row: Strength (text), Dosage Form (Dropdown, `DOSAGE_FORMS`
  const), "Prescription required" (Checkbox); relabeled Generic Name / Manufacturer / Rack-Shelf.
- `interface/.../ProductsDataTable.jsx` — new columns Generic Name/Strength/Dosage Form/Manufacturer +
  red **Rx** tag; relabeled headers; CSV export headers+rows extended (Strength/Dosage Form/Rx Required).
- `interface/.../ViewProductDialog.jsx` — new rows Strength/Dosage Form/Prescription Required; relabeled.
- `interface/.../api/productApi.js` — **critical:** the create/update payload is a field whitelist;
  added strength/dosageForm/scheduleFlag or they'd be silently dropped.

**Verified:** `node --check` passes on the server controller + design doc. No product-route validation
middleware (fields flow straight through). Interface build not run (node_modules missing).

**Deferred (optional):** a dedicated DB-side generic-name view + POS checkout generic lookup — current
listing filter + existing barcode-via-stock lookup cover the acceptance.

## Phase 3 — Batch & expiry surfacing ◐ (code complete 2026-07-24, awaiting runtime verify)

The flagship. Made expiry visible + guarded at checkout. Reused the pre-existing
`stock/byUserIdAndExpiryDate` view.

- **Backend:** new `getExpiryReport` in `server/controllers/stock.controller.js` + route
  `GET /stock/expiry-report` (`stock.routes.js`). One DB-side range query
  `startkey [key] → endkey [key, today+90]` (includes already-expired since those dates sort
  before today), bucketed `expired / within30 / within90`, each item decorated with `daysToExpiry`
  and `writeOffValue` (qty × purchasePrice); returns per-bucket counts + write-off totals. Note: two
  `module.exports` blocks exist in stock.controller.js — the 2nd (end of file) is the live one.
- **Frontend dashboard:** `features/reports/expiryReport/ExpiryReport.jsx` (KPI tiles, bucket filter
  buttons, table with colour-coded days-to-expiry Tags) + thin page `pages/reports/ExpiryReport.jsx`.
  Registered in `pages/index.js` + `main.jsx` route `/report/expiry`; nav "Expiry Report" under Reports
  (gated `hasPermission("stock","view")`). `stockApi.getExpiryReport` + `useStock().getExpiryReport`.
- **Checkout guard:** `pages/pos/Pos.jsx` `addToCart` warns (error toast expired / warn ≤30d) from the
  batch `expiryDate`; **warns, does not block**. Added `expiryDate` to the cart-line object (also for
  the Phase 6 receipt).
- **Manual FEFO / visibility:** `pages/pos/components/stock/StockItem.jsx` cards now show Batch + a
  colour-coded expiry Tag (EXPIRED red · ≤30d orange · ≤90d blue · else green).

**Verified:** `node --check` passes on stock controller + routes. Interface `npm install` (239 pkgs) +
`npm run build` (Vite) run to check compile. Note: the build script inside `interface/` is **`build`**,
not `build-interface` (that's a ROOT-package script).

**Deferred:** true auto-select FEFO + a warn-vs-block settings toggle — need a batch-selector UI (batches
are separate POS cards today).

## Phase 4 — Pack→unit selling ◐ (verified complete 2026-07-24, awaiting runtime click-through)

**Finding:** the inherited engine was already correct — this was a *verify* phase. Traced the full
pack↔loose flow (server decrement + POS price/caps + payload) end-to-end; it meets acceptance with no
logic change.

- Model is 2-tier: `product.packing` = units per pack; cart `unitType` `"product"` = whole pack,
  `"subUnit"` = loose piece. `totalStock` = packs, `totalPacking` = loose pieces = totalStock × packing.
- Server (`transaction.controller.js` ~181–210): subUnit → `totalPacking -= qty`, `totalStock =
  totalPacking/packing` (fractional, 2dp); product → `totalStock -= qty`, `totalPacking =
  ceil(totalStock×packing)`. No mixed-sale drift (totalStock is packing-derived). Refund re-adds symmetrically.
- Price (`interface/src/utils/priceCalculations.js`): loose = `retailPrice/packing` (derived; NO separate
  sub-unit price field), pack = `retailPrice`. Same on client + server.
- **Only change:** relabeled POS unit dropdown "Product"/"Piece" → **"Pack"/"Loose"** (`Pos.jsx`
  `unitOptions`) — labels only; values unchanged.

**Verified:** interface `npm run build` green (built ~21s). Deferred (optional): true 3-tier
box→strip→tablet (current 2-tier meets acceptance; 3rd level needs schema change).

## Phase 6 — Pharmacy receipt & branding ◐ (code complete 2026-07-24, awaiting print check)

**Decision:** did NOT rename `clinic*` settings keys (would orphan saved settings + need migration).
Relabeled visible text + added a new `licenseNumber` field instead.

- **License #** added end-to-end: `server/controllers/settings.controller.js` (destructure + persist +
  getSettings default), `settingApi.js` payload, `SettingsForm.jsx` (state/load/submit + "Drug License No."
  input). Note: settings.controller whitelists fields — must add there or it's dropped.
- **Branding:** SettingsForm legend → "Pharmacy Details"; labels Clinic → Pharmacy Name / Address / Contact.
- **Receipt header** `ReportHeader.jsx` shows "Drug Lic. #" (reads `settings.licenseNumber`).
- **Receipt lines** `ReceiptDialog.jsx` show brand + strength, and a Batch / Exp sub-line. `strength`+`formula`
  now carried into cart line in `Pos.jsx` (addToCart + pending rehydration); batch/expiry already carried (P3).
- **Footer** `ReportFooter.jsx` — added return-policy line. Totals (discount/paid/change) already present.
  Receipt dialog already 320px/mono/xs (80mm-friendly), unchanged.

**Verified:** `node --check` settings controller OK; interface `npm run build` green (~18s).

## Phase 8 — Seed / QA / installers ◐ (seed done 2026-07-24; QA + installers are user-run)

- **Seed:** new `server/scripts/seed-pharmacy.js` + `npm run seed`. 6 categories, 3 suppliers, 10 real
  medicines (with Phase-2 fields), 12 stock batches with varied expiry (expired/≤30d/31–90d/fresh; Panadol +
  Augmentin get 2 batches). Opens PouchDB directly at the pharmacy path (NOT db/config.js — that starts sync);
  scopes to the existing admin (`createdBy = admin._id`); idempotent (deterministic `seed-*` ids + upsert).
  `node --check` passes.
- Fixed Phase-0 leftover: `server/package.json` name → `pharmacy-management-system-server`.
- **No test suite exists** (server `npm test` is the default placeholder) → QA is a manual checklist (in Phase-8 doc).
- **Installers** (`npm run dist` = electron-builder --win, unsigned) documented; can't be produced headless here.

## MVP status: ALL build phases (0,1,2,3,4,6,8-seed) code-complete & interface build green. Remaining = user
## runtime click-through (QA checklist) + `npm run dist` installers.

## Phase 5 — Customer credit / khata ◐ (code complete 2026-07-24, build green, awaiting runtime verify) [v1.1]

Correction: `paymentStatus` did NOT pre-exist on transactions (plan was wrong) — added it. Unused `byCustomer`
view (keyed on never-set `doc.customer`) superseded.

- **Server:** `createTransaction` now computes server-authoritative `customer`/`amountDue`/`paymentStatus`
  (walk-in always paid). New design view `creditByUserAndCustomer` keyed `[adminId, customer]`, amountDue>0
  only (auto-registers via setupDesignDocs view-diff). New endpoints `GET /transactions/ledger/:customerId`
  + `POST /transactions/receive-payment` (FIFO oldest-first, guards walk-in + overpay). node --check all pass.
- **Client:** `transactionApi`/`useTransaction` get `getCustomerLedger` + `receivePayment`. `ProcessPaymentDialog`
  allows paid<total ONLY for a named customer (walk-in blocked) with red Balance row + "Save on Credit" button.
  New `CustomerLedgerDialog.jsx` (outstanding + credit table + receive-payment) opened via a wallet action in
  `PatientsDataTable`. Interface build green (~15s).

## Phase 7 — Reports tuning ◐ (code complete 2026-07-24, build green, awaiting runtime verify) [v1.1]

- **Stock valuation:** `getStockValuation` (`stock.controller.js`) + `GET /stock/valuation` — Σ(qty×cost),
  retail value, potential profit, SKU/batch counts, per-category breakdown.
- **Fast/slow movers:** `getProductMovers` (`transaction.controller.js`) + `GET /transactions/movers` —
  units sold/product from PAID txns over a date range (default 30d) via `byDateRange` view; qty normalized to
  loose units; UI flags top-5 FAST / bottom-5 SLOW.
- **Expiry write-off:** already in Phase 3 Expiry Report (`writeOffValue`) — not rebuilt.
- **UI:** `features/reports/inventoryReport/InventoryReport.jsx` + page + route `/report/inventory` + nav
  "Inventory Report". Client `stockApi.getValuation`/`transactionApi.getMovers` + hook wrappers. node --check
  + interface build both green.

## Gap-closing pass (2026-07-24) — "fix all the gaps":
- **Admin self-register UI** — `AdminLogin.jsx` now has a login/register toggle (calls `POST /admin/register`);
  removes the script-only workaround. Also fixed a latent bug: "Login as Staff" had no `type` → acted as a
  form submit; now `type="button"`.
- **Expiry warn/block setting** — new `expiryPolicy` ("warn" | "block") end-to-end: `settings.controller.js`,
  `settingApi.js`, `SettingsForm.jsx` (Dropdown). Enforced in `Pos.jsx` addToCart: policy "block" prevents
  adding an expired batch to the cart; "warn" (default) just toasts. Completes the Phase-3 deferred half.
  (True FEFO auto-select still deferred — needs a batch-picker UI; colour-coded cards give manual FEFO.)
- **Default branding settings** — `seed-pharmacy.js` now seeds a default settings doc (City Care Pharmacy,
  license DRAP-LHR-00123, expiryPolicy warn) if none exists, so receipts have a header out of the box.
- **Sample sales** — new `seed-sales.js` (`npm run seed:sales`): 2 customers, 9 walk-in + 2 credit sales
  over the last ~20 days → populates fast/slow movers, sales summary, and the khata ledger (2 outstanding
  balances). Idempotent; does NOT decrement stock (demo data).
- New npm scripts: `seed:sales`, `setup:designdocs` (added `setup-designdocs.js` earlier for view recovery).
- Still open (need user decision/config, not code): Windows installer rebuild (done in this pass),
  runtime click-through QA, CouchDB cloud-sync config, 3-tier box→strip→tablet, automated test suite.

## Startup "Cannot find module" fixes (2026-07-24) — files/deps the fork left out:
- **`server/node_modules` was never installed** for the desktop → server died on `Cannot find module
  'macaddress'`. Fix: `cd server && npm install`. (Runbook: root + server + interface all need `npm install`.)
- **`installers/setupEvents.js` was missing** (dropped in the fork like node_modules) → Electron main threw
  `Cannot find module './installers/setupEvents'` (JS error dialog, app wouldn't open). It's required at
  `main.js:1` (Squirrel install-event handler). Recreated it (generic boilerplate) in BOTH
  `pharmacy-management-desktop/installers/` and `pharmacy-management-desktop-client/installers/`.
- Consequence: the installers built BEFORE these fixes are broken (missing setupEvents.js + maybe deps) —
  **rebuild `npm run dist`** for both apps after this fix. Dev `npm run start` now boots (server 401 on :8200).

## Post-build bug-fix pass (2026-07-24, after first runtime test) — adversarial review of the session's diff:
- **ProcessPaymentDialog.jsx** — `procedures.reduce(...)` was unguarded; `Pos.jsx` set `procedures` to
  `null` (no-procedures pharmacy sale / pending reload) → checkout crashed "cannot read reduce of null".
  Fixed: `(procedures || []).reduce` + `Pos.jsx` setProcedures `|| []`.
- **ProductForm.jsx** — catch block referenced block-scoped `response` (ReferenceError) + severity 'success'
  on failure. Fixed to use `error?.response?.data?.message` + severity 'error'.
- **ViewProductDialog.jsx** — removed dead `handleSuccess` referencing undeclared `onSuccess`.
- **Pos.jsx** patient dropdown — hardened `...(allPatients || []).map` (spread of undefined risk).
- **transaction.controller.js `getProductMovers`** — `byDateRange` keys on admin||createdBy so staff-rung
  sales were dropped; switched to `byAdminOrStaff` (keyed adminId) + JS date filter (matches getTransactionsReport).
- **logger.js (root + server/utils)** — Phase-0 leftover: logs wrote to `clinic-management-system` path →
  fixed to `pharmacy-management-system` (both). (Also confirmed main.js SERVER_PORT defaults 8200 correctly;
  the `:8100` log lines were a stale old session, not this build.)

## ============ ALL 9 PHASES (0–8) CODE-COMPLETE; interface build green. ============
## Remaining is NOT coding: (1) user runtime click-through of the Phase-8 QA checklist (boot :8200, `npm run
## seed`, sell/credit/refund/print/reports), (2) `npm run dist` Windows installers (desktop + client, unsigned).
## Deferred non-blocking niceties: P3 true FEFO auto-select + warn/block setting; P4 3-tier box→strip→tablet.
