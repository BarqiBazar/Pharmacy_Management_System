# Phase 2 — Pharmacy Product Model   ◐ (code complete 2026-07-24 — awaiting runtime verify)

**Goal:** products carry the fields a pharmacist searches and bills by.

## Design decision (reuse-first)
The inherited product model already had pharmacy equivalents — **reused, not duplicated**:
`formula` = **Generic Name**, `company` = **Manufacturer**, `shelfNumber` = **Rack / Shelf No.**
Only the three genuinely-missing fields were added: **`strength`**, **`dosageForm`**, **`scheduleFlag`** (Rx).

## Tasks
- [x] Schema — added `strength`, `dosageForm`, `scheduleFlag` to `createProduct` + `editProduct` (+ CSV import) in `product.controller.js`.
- [x] Form — new inputs (Strength text, Dosage Form dropdown, "Prescription required" checkbox) + relabeled Generic Name / Manufacturer / Rack-Shelf (`ProductForm.jsx`).
- [x] Table — added Generic Name / Strength / Dosage Form / Manufacturer columns + an **Rx** tag; relabeled headers (`ProductsDataTable.jsx`).
- [x] View dialog — added Strength / Dosage Form / Prescription-Required rows; relabeled (`ViewProductDialog.jsx`).
- [x] API — added the 3 fields to `create`/`update` payload whitelists (`productApi.js`) — **without this they'd be silently dropped**.
- [x] CSV export/import — added Strength / Dosage Form / Rx Required columns.
- [x] **Search by generic name** — already works via the `getProducts` filter (searches `formula`); also added `strength` to the filter.
- [ ] **Runtime verify (OPEN — user):** create a medicine with generic/strength/manufacturer/rack; confirm it saves, shows in table (+Rx tag), and is findable by generic name in the products search.
- [ ] _(Optional, deferred)_ dedicated DB-side generic-name view + wire into POS checkout lookup — current filter covers listing search; POS barcode lookup already exists via stock.

## Files changed
`server/controllers/product.controller.js`, `interface/src/features/products/{components/ProductForm.jsx,
components/ProductsDataTable.jsx, components/ViewProductDialog.jsx, api/productApi.js}`.

## Acceptance
Create a medicine with generic/strength/manufacturer/rack; find it by **generic name** in product search
(barcode lookup already present at checkout via stock).
