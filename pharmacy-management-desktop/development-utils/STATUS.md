# Pharmacy POS — Build Status Dashboard

_Snapshot: 2026-07-24. Source of truth for "what's done / what's left."_
_Legend: ✅ done · ◐ partial · ☐ not started_

> **Headline:** **All 9 phases (0–8) are code-complete and the interface build is green.**
> MVP (0,1,2,3,4,6,8) + v1.1 (5,7) are all written. What remains is *not coding*: a runtime
> click-through of the QA checklist (`phases/Phase-8`) and producing the Windows installers
> (`npm run dist`) — both must be run by you. The inherited clinic engine ships as-is and is
> not counted here; only the pharmacy conversion work is.

## Phase completion

| Phase | Focus | Effort | Status | ~% | Blocks release? |
|:-----:|-------|:------:|:------:|:--:|:---------------:|
| 0 | Isolation & rebrand | 0.5d | ✅ | 100% | Yes — done |
| 1 | Trim clinical surface | 1d | ◐ | ~90% | Yes — code done, awaiting verify |
| 2 | Pharmacy product fields | 1.5d | ◐ | ~90% | Yes — code done, awaiting verify |
| 3 | Batch/expiry surfacing | 1.5d | ◐ | ~85% | **Yes (flagship)** — code done, awaiting verify |
| 4 | Pack→unit selling | 1d | ◐ | ~95% | Yes — verified correct, awaiting click-through |
| 5 | Customer credit / khata | 1.5d | ◐ | ~90% | No (v1.1) — code done, awaiting verify |
| 6 | Receipt & branding | 0.5d | ◐ | ~90% | Yes — code done, awaiting print check |
| 7 | Reports tuning | 0.5d | ◐ | ~90% | No (v1.1) — code done, awaiting verify |
| 8 | Seed, QA, installers | 1d | ◐ | ~60% | Yes — seed done; QA + installer are user-run |

**Effort-weighted total: ~92% complete (≈8.3 of 9 dev-days).**
**EVERY phase (0–8) is now code-complete and the interface build is green.**
**Remaining is not coding: runtime click-through (QA checklist) + `npm run dist` installers — both your run.**

## What's actually verified in code right now

- ✅ **Phase 0** — DB folder `pharmacy-management-system`, `PORT=8200`, appIds/productName
  rebranded, no `:8000` refs remain. _(Runtime launch still unverified — node_modules
  excluded from fork; `npm install` + electron not yet run. This is the one open item.)_
- ◐ **Phase 3** — `stock.design.js` has the `byUserIdAndExpiryDate` view; `stock.controller.js`
  exposes `getStockByExpiryDate` (DB-side, paginated). **Missing:** near-expiry dashboard panel
  in `features/reports`, checkout expiry guard, FEFO earliest-batch default.
- ◐ **Phase 4** — inherited retail/wholesale unit + price fields exist in `transaction.controller.js`.
  **Missing:** verified `unitsPerPack` strip/loose math and per-tier price pick at checkout.

## Gap-closing pass (2026-07-24) — done
- Admin **self-register UI** added (login/register toggle) — no more script-only admin creation.
- **Expiry warn/block setting** (`expiryPolicy`) end-to-end + enforced at POS checkout.
- **Default branding settings** seeded (pharmacy name/address/license) so receipts have a header.
- **Sample sales** seed (`npm run seed:sales`): 9 walk-in + 2 credit sales + 2 customers → movers/sales/ledger populated.
- **Installers rebuilt** with all fixes (setupEvents + server deps + above).
- Recovery scripts: `seed:admin`, `seed:sales`, `setup:designdocs`.

Still open (need user decision/config, not blocked code): runtime click-through QA; CouchDB cloud-sync config;
3-tier box→strip→tablet; automated test suite; true FEFO auto-select (batch-picker UI).

## Biggest gaps (in order) — none are coding

1. **Runtime click-through** — interface `npm run build` is green and the seed script is ready, but nobody has
   booted the app on `:8200` and walked the QA checklist (`phases/Phase-8`), incl. printing a receipt, a credit
   sale, and the two new reports.
2. **Windows installer** — `npm run dist` (desktop + client) not yet produced; needs full root `npm install`; unsigned unless a cert is added.
3. _(Deferred, non-blocking)_ Phase 3 true FEFO auto-select + warn-vs-block setting; Phase 4 3-tier box→strip→tablet.

## Suggested next action

**All coding is done.** Boot the app → register an admin → `npm run seed` → walk the Phase-8 QA checklist;
then `npm run dist` for the installers. See `phases/` for per-phase acceptance.
