# Phase 8 — Seed Data, QA & Installers   ◐ (seed done 2026-07-24; QA + installers are user-run)

**Goal:** ship a fresh-install-ready, QA'd, packaged build.

## Seed — DONE
- New **`server/scripts/seed-pharmacy.js`** (+ `npm run seed` in server/package.json). `node --check` passes.
  - 6 categories, 3 suppliers, 10 real medicines (generic/strength/dosageForm/manufacturer/rack/Rx),
    12 stock batches with **varied expiry** (1 expired · 1 ≤30d · 3 in 31–90d · rest fresh) — exercises the
    Phase 3 dashboard, checkout guard and FEFO cards. Panadol & Augmentin get two batches (FEFO + expired-in-stock).
  - Opens PouchDB directly at the **pharmacy** app-data path (does NOT require `db/config.js`, which starts
    CouchDB sync). Scopes to the **existing** admin (`createdBy = admin._id`) — create your admin in the app first.
  - **Idempotent:** deterministic `seed-*` ids + upsert; safe to re-run.
- Also fixed a Phase-0 leftover: `server/package.json` name `clinic-management-system` → `pharmacy-management-system-server`.
- Old clinic **migration** scripts (`1-inject-category…`, `4_denormalize_stock.js`, etc.) left in place as history;
  note `4_denormalize_stock.js` points at the old `clinic-management-system` path — do not run it against the pharmacy DB.

**How to seed:**
```
# 1) launch the app once and register an admin
# 2) from server/:
npm run seed          # or: node scripts/seed-pharmacy.js
```

## Test suite — N/A
There is **no server test suite** (`server` `npm test` is the default placeholder; no `server/test/` dir).
"Run npm test" from the plan is moot — QA is the manual checklist below. (Adding a real test harness is out of scope for MVP.)

## QA checklist (manual — run on the booted app, `:8200`)
- [ ] Boot: `npm install` (root + server + interface) → `npm run build-interface` → `npm run start`; app opens on :8200.
- [ ] **P1** nav shows Inventory · Customers · Staff · Billing · Reports (no clinical modules); Customers CRUD works.
- [ ] **P2** add a medicine with generic/strength/dosageForm/manufacturer/rack + Rx → shows Rx tag; searchable by generic name.
- [ ] **P3** Reports → Expiry Report shows expired/≤30d/31–90d buckets with write-off; POS card shows coloured expiry; adding an expired/near batch pops the warning.
- [ ] **P4** sell 3 loose from a 10-pack strip → 7 pieces remain, line = 3× unit price; sell a full pack → decrements a pack.
- [ ] **P6** set Pharmacy Name/Address/License in Settings; complete a sale; print → header shows pharmacy + Drug Lic. #, each line shows strength + batch + expiry, footer shows return policy.
- [ ] Refund a sale → stock restored; reprint works.
- [ ] LAN: client app on another PC points at `:8200` and can sell.

## Installers — user-run (cannot be produced headless here)
```
# desktop app root:
npm run dist          # electron-builder build --win --publish never  → dist/*.exe (NSIS)
# repeat in pharmacy-management-desktop-client/
```
Prereqs: full `npm install` at root (pulls electron + electron-builder + downloads win binaries). Code-signing
is not configured (unsigned installer) — add a cert to `build.win` if a signed build is required.

## Acceptance
Fresh install → seed → sell → refund → reprint → reports, all green; installer produced.
(Seed ✅ ready; sell/refund/reprint/reports code-complete & build-green; **click-through + installer are your run.**)
