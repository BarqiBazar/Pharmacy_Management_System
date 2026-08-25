# Phase 4 — Pack → Unit Selling (strip/tablet)   ◐ (verified complete 2026-07-24 — awaiting runtime verify)

**Goal:** buy by box, sell by strip **or** loose tablet, with correct stock math and pricing.

## Finding: the engine was already correct — this was a *verify* phase, not a build.
Traced the full pack↔loose flow end-to-end (server + POS). It meets acceptance with **no logic change**.

**Model (2-tier):** `product.packing` = **unitsPerPack** (pieces per pack). Cart `unitType`:
`"product"` = whole pack, `"subUnit"` = loose piece. Stock: `totalStock` = whole packs,
`totalPacking` = loose pieces = `totalStock × packing`.

**Server decrement** (`transaction.controller.js` ~181–210), verified against acceptance (packing 10, 1 strip):
- Sell 3 loose (`subUnit`, qty 3): `totalPacking 10→7`, `totalStock 0.7` ✓ (7 pieces left, fractional pack).
- Sell 1 pack (`product`, qty 1): `totalStock 0`, `OUT_OF_STOCK` ✓.
- Validation caps: `product` qty ≤ totalStock, `subUnit` qty ≤ totalPacking. No mixed-sale drift bug
  (`ceil(totalStock×packing)` stays consistent because totalStock is itself packing-derived).
- **Refund path re-adds** stock symmetrically for both unit types (~795–808).

**Price (`interface/src/utils/priceCalculations.js`):** loose price is **derived** = `retailPrice / packing`
(no separate sub-unit price field); pack price = `retailPrice`. Same formula on client and server. ✓

**POS caps (`CartItem.jsx` `getMaxQuantity`):** product → `totalStock`; subUnit → `totalStock × packing`. ✓

## Change made
- [x] Relabeled the cart unit dropdown **"Product"/"Piece" → "Pack"/"Loose"** (`Pos.jsx` `unitOptions`) —
      display only; the `product`/`subUnit` values (which drive all math) are unchanged.

## Tasks
- [x] `unitsPerPack` exists as `product.packing`.
- [x] Loose sale decrements fractional pack stock correctly — verified.
- [x] Price picks the correct tier (pack vs loose) — verified.
- [x] Unit selector in the cart line — exists (relabeled for clarity).
- [ ] **Runtime verify (OPEN — user):** at POS, sell 3 loose from a 10-pack strip → 7 pieces remain, line = 3× unit price.
- [ ] _(Deferred, optional)_ true 3-tier box→strip→tablet hierarchy — model is 2-tier (pack↔piece), which
      satisfies the acceptance; a third level would need a schema change.

## Acceptance
Sell 3 tablets from a strip of 10 → 7 remain, line price 3 × unit price; a full pack decrements by pack. ✅ (verified in code; pending runtime click-through)
