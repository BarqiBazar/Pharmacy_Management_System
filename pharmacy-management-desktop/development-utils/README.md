# development-utils — index

Working docs for the Pharmacy POS build. Read in this order:

| File | What it is |
|------|------------|
| [`STATUS.md`](./STATUS.md) | **Start here.** Live completion dashboard — % done, gaps, next action. |
| [`Phases.md`](./Phases.md) | The full ordered build plan (Phase 0 → 8), goals & acceptance. |
| [`Memory.md`](./Memory.md) | Running progress log — append as phases complete. |
| [`phases/`](./phases/) | One file per phase: status, task checklist, files, remaining work. |

## Conventions
- Keep the app **runnable after every phase**; never leave the build broken.
- When you finish work, update **three** places: the phase file's checklist, `STATUS.md`
  (%/badge), and append a note to `Memory.md`.
- Statuses: ✅ done · ◐ partial · ☐ not started.

## Phase files
- [Phase 0 — Isolation & Rebrand](./phases/Phase-0-Isolation-Rebrand.md) ✅
- [Phase 1 — Trim Clinical Surface](./phases/Phase-1-Trim-Clinical-Surface.md) ☐
- [Phase 2 — Pharmacy Product Model](./phases/Phase-2-Pharmacy-Product-Model.md) ☐
- [Phase 3 — Batch & Expiry Surfacing](./phases/Phase-3-Batch-Expiry-Surfacing.md) ◐
- [Phase 4 — Pack → Unit Selling](./phases/Phase-4-Pack-Unit-Selling.md) ◐
- [Phase 5 — Customer Credit / Khata](./phases/Phase-5-Customer-Credit-Khata.md) ☐
- [Phase 6 — Receipt & Branding](./phases/Phase-6-Receipt-Branding.md) ☐
- [Phase 7 — Reports Tuning](./phases/Phase-7-Reports-Tuning.md) ☐
- [Phase 8 — Seed, QA & Installers](./phases/Phase-8-Seed-QA-Installers.md) ☐
