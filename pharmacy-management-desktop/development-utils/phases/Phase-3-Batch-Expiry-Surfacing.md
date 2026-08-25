# Phase 3 — Batch & Expiry Surfacing   ◐ (code complete 2026-07-24 — awaiting runtime verify)

**Goal:** expiry is impossible to miss. Data already lives in `stock` (`batchNumber`, `expiryDate`);
this phase makes it visible and enforced.

## Tasks
- [x] **DB view** — `byUserIdAndExpiryDate` in `stock.design.js` (pre-existing, reused).
- [x] **Dashboard endpoint** — new `getExpiryReport` in `stock.controller.js` + route `GET /stock/expiry-report`.
      One DB-side range query (`startkey [key]` → `endkey [key, today+90]`) that **includes already-expired**
      stock; buckets into `expired / within30 / within90`; decorates each item with `daysToExpiry` and
      `writeOffValue` (qty × purchasePrice); returns per-bucket counts + write-off totals.
- [x] **Dashboard UI** — `features/reports/expiryReport/ExpiryReport.jsx` + page `pages/reports/ExpiryReport.jsx`;
      KPI tiles (expired / ≤30d / 31–90d with write-off ≈), bucket filter buttons, table with days-to-expiry
      Tags (red/orange/blue). Route `/report/expiry`; nav "Expiry Report" under Reports (stock-view gated).
- [x] **API/hook** — `stockApi.getExpiryReport` + `useStock().getExpiryReport`.
- [x] **Checkout guard** — `addToCart` in `pages/pos/Pos.jsx` now warns (error toast for expired, warn for
      ≤30d) using the batch `expiryDate`; **warns, does not block** (meets acceptance). `expiryDate` is now
      carried into the cart-line object (also needed for the Phase 6 receipt).
- [x] **Expiry visibility / manual FEFO** — POS stock cards (`StockItem.jsx`) show Batch + a colour-coded
      expiry Tag (EXPIRED red · ≤30d orange · ≤90d blue · else green), so the counter can pick earliest-expiry.
- [ ] **Runtime verify (OPEN — user):** open Reports → Expiry Report (buckets populate); add an expired/near-
      expiry batch at POS and confirm the warning + card colour.
- [ ] _(Deferred)_ true auto-select FEFO + a warn-vs-block setting toggle — needs a batch-selector UI that
      doesn't exist yet (batches are separate cards today). Manual FEFO is enabled via the coloured cards.

## Files changed
`server/controllers/stock.controller.js`, `server/routes/stock.routes.js`,
`interface/src/features/stock/{api/stockApi.js,hooks/useStock.js}`,
`interface/src/features/reports/expiryReport/ExpiryReport.jsx` (new),
`interface/src/pages/reports/ExpiryReport.jsx` (new), `interface/src/pages/index.js`, `interface/src/main.jsx`,
`interface/src/components/Navbar.jsx`, `interface/src/pages/pos/Pos.jsx`,
`interface/src/pages/pos/components/stock/StockItem.jsx`.

## Acceptance
An expired batch shows on the dashboard and raises a warning at checkout; near-expiry stock is listed with days-to-expiry. ✅ (pending runtime verify)
