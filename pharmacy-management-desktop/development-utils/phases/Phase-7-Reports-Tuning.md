# Phase 7 — Reports Tuning   ◐ (code complete 2026-07-24 — awaiting runtime verify · v1.1)

**Goal:** reports answer pharmacy questions.

## Tasks
- [x] **Stock valuation** — new `getStockValuation` (`stock.controller.js`) + `GET /stock/valuation`:
      Σ(qty×cost), retail value, potential profit, SKU/batch counts, per-category breakdown.
- [x] **Fast / slow movers** — new `getProductMovers` (`transaction.controller.js`) + `GET /transactions/movers`:
      aggregates units sold per product from PAID transactions over a date range (default last 30d), qty
      normalized to loose units; UI flags top-5 FAST / bottom-5 SLOW.
- [x] **Expiry write-off** — already delivered in Phase 3's Expiry Report (`writeOffValue` per bucket). Not rebuilt; noted/linked.
- [x] Existing daily cash reconciliation / sale summary / ledger reports — untouched (already fit a till).
- [x] **UI** — new `features/reports/inventoryReport/InventoryReport.jsx` (valuation KPIs + category table +
      movers table with date range) + page wrapper; route `/report/inventory`; nav "Inventory Report" (stock-view gated).
      Client: `stockApi.getValuation`/`useStock.getValuation`, `transactionApi.getMovers`/`useTransaction.getMovers`.
- [ ] **Runtime verify (OPEN — user):** Reports → Inventory Report shows stock value + category split; movers
      table lists top sellers for the date range (seed + a few sales first).

## Files changed
`server/controllers/{stock.controller.js,transaction.controller.js}`,
`server/routes/{stock.routes.js,transaction.routes.js}`,
`interface/src/features/stock/{api/stockApi.js,hooks/useStock.js}`,
`interface/src/features/transaction/{api/transactionApi.js,hooks/useTransaction.js}`,
`interface/src/features/reports/inventoryReport/InventoryReport.jsx` (new),
`interface/src/pages/reports/InventoryReport.jsx` (new), `interface/src/pages/index.js`, `interface/src/main.jsx`,
`interface/src/components/Navbar.jsx`.

## Acceptance
Owner can pull today's sales, current stock value, and near-expiry write-off in ≤3 clicks. ✅ (pending runtime verify)
