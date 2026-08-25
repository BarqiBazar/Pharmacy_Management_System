# Pharmacy POS — Phased Build Plan

**What this is:** a Windows desktop **Pharmacy / Medical Store POS**, forked from the Logicexer Clinic
Management System (`Imran clinic POS/clinic-management-desktop`). The clinic already ships the full retail
engine — products, batch/expiry stock, barcode/QR, distributors (suppliers), cart/checkout, refunds,
stock-history, expenses and reports. This plan turns that engine into a purpose-built medical-store product
with the **minimum, ordered** set of changes.

**Golden rules while building**
- Keep the app **runnable after every phase**. Never leave `main` broken.
- **Reuse first.** Every entity already has the pattern `controller + route + designDoc` (server) and
  `feature/{api,components,hooks}` (interface). Match it; don't invent new patterns.
- Preserve **multi-tenant scoping**: every query is scoped by `key = role === "admin" ? user._id : user.adminId`.
- Billing stays **record-only** (`cash | bank_transfer | digital_wallet`), no payment gateway — correct for a
  cash-and-bank pharmacy counter.
- Do **not** touch the sibling `Imran clinic POS/` or `Hospital Management System/` projects.
- Update `development-utils/Memory.md` (create on first coding session) as phases complete.

**Reuse budget:** ~85% of the code ships unchanged. The work below is the ~15% that makes it a pharmacy.

---

## Phase 0 — Isolation & Rebrand  *(half day — do this FIRST, nothing runs safely until it's done)*

**Goal:** the pharmacy app runs standalone and **cannot collide** with the clinic app's local databases,
port, CouchDB sync targets, or installer identity.

**Do:**
1. `server/db/config.js` (lines ~20 & ~23): change the app-data folder
   `"clinic-management-system"` → `"pharmacy-management-system"`. *(Critical — otherwise both apps read/write
   the same PouchDB files on this machine.)*
2. `server/.env.example` and your real `server/.env`:
   - `PORT=8000` → `PORT=8200`  and  `SERVER=http://localhost:8000` → `http://localhost:8200`
   - Set a **strong** `JWT_SECRET` (not `secret`).
   - `COUCH_DB_URI`: point at a **separate CouchDB database set** (or prefix every synced db name — see
     `server/db/config.js` `syncDatabase(...)` calls). If clinic + pharmacy sync to the same CouchDB with the
     same names (`staff`, `products`, …) their cloud data merges. Use a distinct CouchDB or a `pharma_` prefix.
3. `package.json` (desktop **and** client):
   - `"name"`: `clinic-management-system` → `pharmacy-management-system`
   - `build.appId`: `com.logicexer.clinicmanagementsystem` → `com.logicexer.pharmacypos`
   - `build.productName`: `Clinic Management System` → `Pharmacy POS`
4. Client app: repeat the `PORT`/`SERVER` change so the client points at `:8200`.
5. Rebrand assets/strings: window title, `loading.html`, logo in `assets/`, login-screen name.

**Acceptance:** launch pharmacy + clinic on the same PC at the same time — both run, on different ports, with
**separate** local databases (check `%APPDATA%\pharmacy-management-system\...` exists and is independent).

---

## Phase 1 — Trim the clinical surface  *(1 day)*

**Goal:** remove/hide the pure-clinic modules a medical store doesn't sell, without breaking builds.

**Decision — hide, don't delete (recommended):** gate these behind a feature flag / nav removal so the code
stays for future verticals but users never see them: **Appointments, Doctors, Diseases, Procedures**.
- Interface: remove their entries from the sidebar/nav and routes (`interface/src/features/{appointments,doctors,diseases,procedures}` + their nav links).
- Keep **Patients** — repurpose as **Customers** (needed for credit/khata in Phase 5).
- Server routes can stay mounted (harmless); just stop calling them from the UI.

**Acceptance:** nav shows only pharmacy-relevant modules; app builds and runs; no dead links.

---

## Phase 2 — Pharmacy product model  *(1–2 days)*

**Goal:** products carry the fields a pharmacist searches and bills by.

**Add to the product schema + form + table** (`server/controllers/product.controller.js`,
`server/designDocs/product.design.js`, `interface/src/features/products/`):
- `genericName` (salt/formula), `strength` (e.g. 500mg), `dosageForm` (tablet/syrup/injection),
  `manufacturer`, `scheduleFlag` (prescription-required Y/N), `rackLocation` (shelf/bin).
- Search view: allow lookup by **generic name** and **barcode**, not just brand name (extend the existing
  `products/byUserId...` design-doc view or add a search view).

**Acceptance:** create a medicine with generic/strength/manufacturer/rack; find it at checkout by barcode
**and** by generic name.

---

## Phase 3 — Batch & expiry surfacing  *(1–2 days — the headline pharmacy feature)*

**Goal:** expiry is impossible to miss. The data already exists in `stock` (`batchNumber`, `expiryDate`); this
phase makes it visible and enforced.

**Do:**
- **Near-expiry / expired dashboard**: a new report view over `stock` grouping by `expiryDate` buckets
  (expired · ≤30d · ≤90d). Add a CouchDB view in `server/designDocs/stock.design.js` (emit by expiry) +
  a `feature/reports` panel. *(Prefer DB-side filtering, not fetch-all.)*
- **Checkout guard**: in the sale flow, warn (or block per setting) when the selected batch is expired /
  near-expiry. Reuse the existing cart component in `interface/src/features/transaction/`.
- **FEFO hint**: when multiple batches exist, default-select the **earliest-expiry** batch.

**Acceptance:** an expired batch shows on the dashboard and raises a warning at checkout; near-expiry stock is
listed with days-to-expiry.

---

## Phase 4 — Pack → unit selling (strip/tablet)  *(1 day)*

**Goal:** buy by box, sell by strip **or** loose tablet, with correct stock math and pricing.

**Do:** the stock model already has retail/wholesale unit + price fields — **verify and finish** the
conversion in `stock.controller.js` and the sale path in `transaction.controller.js`:
- Define `unitsPerPack` (tablets per strip / strips per box) and ensure a sale of N loose units decrements
  fractional pack stock correctly.
- Price picks up the right tier (loose vs strip vs box) at checkout.

**Acceptance:** sell 3 tablets from a strip of 10 → stock shows 7 tablets remaining and the line price is
3 × unit price; selling a full box decrements by pack.

---

## Phase 5 — Customer credit / Khata  *(1–2 days — optional but high-value locally)*

**Goal:** support "udhaar" — a customer's running balance, common in medical stores.

**Do:** reuse the repurposed **Customers** (ex-Patients) records + `transactions`:
- Add `paymentStatus` handling for `partial`/`unpaid` on a sale (fields already exist on transactions).
- A per-customer ledger view: outstanding balance = Σ(unpaid + partial). Add a designDoc view keyed by
  customer id, and a small `feature/customers` ledger panel + "receive payment" action.

**Acceptance:** sell on credit to a named customer; their outstanding balance rises; recording a payment
lowers it; balance survives a restart (persisted).

---

## Phase 6 — Pharmacy receipt & branding  *(half day)*

**Goal:** the printed slip looks like a medical-store invoice.

**Do:** reuse the existing receipt/print components (`FeeReceipt`/receipt modal pattern + printer selector):
- Header = pharmacy name/logo/address/license #; line items show brand + strength + batch + expiry;
  totals show discount/paid/change; footer = return policy.
- Confirm thermal (80mm) layout via the existing print settings.

**Acceptance:** a completed sale prints an 80mm receipt with batch/expiry per line and the pharmacy header.

---

## Phase 7 — Reports tuning  *(half day)*

**Goal:** reports answer pharmacy questions.

**Do:** on top of the existing sales-summary / profit-loss / expense reports, add:
- **Stock valuation** (Σ qty × cost) and **fast/slow movers**.
- **Expiry write-off** report (from Phase 3 buckets).
- Keep the existing daily cash reconciliation / closing — it already fits a till.

**Acceptance:** owner can pull today's sales, current stock value, and near-expiry write-off in ≤3 clicks.

---

## Phase 8 — Seed data, QA & installers  *(1 day)*

**Do:**
- Rewrite the seed scripts (`server/scripts/seed-*.js`) with real medicine names/categories/manufacturers,
  sample batches with varied expiry dates, and a few suppliers.
- Full QA pass against the acceptance criteria above; run the server test suite (`npm test`).
- Build Windows installers (`npm run dist` in each app). Confirm the LAN server↔client flow on `:8200`.

**Acceptance:** fresh install → seed → sell → refund → reprint → reports, all green; signed installer produced.

---

## Suggested order & effort

| Phase | Focus | Effort | Blocks release? |
|------:|-------|:------:|:---------------:|
| 0 | Isolation & rebrand | 0.5d | **Yes — do first** |
| 1 | Trim clinical modules | 1d | Yes |
| 2 | Pharmacy product fields | 1–2d | Yes |
| 3 | Batch/expiry surfacing | 1–2d | **Yes (flagship)** |
| 4 | Pack→unit selling | 1d | Yes |
| 5 | Customer credit/khata | 1–2d | No (v1.1) |
| 6 | Receipt & branding | 0.5d | Yes |
| 7 | Reports tuning | 0.5d | No (v1.1) |
| 8 | Seed, QA, installers | 1d | Yes |

**MVP (sellable v1):** Phases 0,1,2,3,4,6,8 → ~6–8 working days.
**v1.1:** add Phases 5 & 7.

---

## File-change cheat-sheet (where each phase lives)

- **Config/isolation:** `server/db/config.js`, `server/.env`, `package.json` (both apps), `main.js`, `loading.html`, `assets/`
- **Products:** `server/controllers/product.controller.js`, `server/designDocs/product.design.js`, `interface/src/features/products/*`
- **Stock/batch/expiry:** `server/controllers/stock.controller.js`, `server/designDocs/stock.design.js`, `interface/src/features/stock/*`, `interface/src/features/reports/*`
- **Sale/checkout:** `server/controllers/transaction.controller.js`, `interface/src/features/transaction/*`
- **Customers/credit:** ex-`patients` feature + `transaction` ledger views
- **Receipt/print:** existing receipt component + `interface/src/features/settings` print settings
- **Seed/QA:** `server/scripts/seed-*.js`, `server/test/*`
