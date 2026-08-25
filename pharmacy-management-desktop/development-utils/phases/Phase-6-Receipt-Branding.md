# Phase 6 — Pharmacy Receipt & Branding   ◐ (code complete 2026-07-24 — awaiting runtime verify)

**Goal:** the printed slip looks like a medical-store invoice.

## Design decision (low-risk, reuse-first)
**Did NOT rename the `clinic*` settings keys** — renaming would orphan any saved settings doc and need a
migration + server changes. Instead: relabeled the visible SettingsForm text to pharmacy terms and added a
new **`licenseNumber`** field (additive, end-to-end). The keys `clinicName/clinicLocation/...` now simply
hold the pharmacy's name/address behind pharmacy-worded labels.

## Tasks
- [x] **License #** field added end-to-end: `settings.controller.js` (destructure + persist + default),
      `settingApi.js` (payload), `SettingsForm.jsx` (state/load/submit + input "Drug License No.").
- [x] **Branding relabel:** SettingsForm legend "General System Settings" → **"Pharmacy Details"**;
      labels Clinic Name/Location/Contact → **Pharmacy Name / Address / Contact Number**.
- [x] **Receipt header** (`ReportHeader.jsx`) now shows **Drug Lic. #** under name/address/contact (logo already there).
- [x] **Receipt line items** (`ReceiptDialog.jsx`) show **brand + strength** on line 1 and a
      **Batch / Exp** sub-line beneath. `strength` + `formula` now carried into the cart line
      (`Pos.jsx` addToCart + pending-rehydration); `batchNumber`/`expiryDate` already carried (Phase 3).
- [x] **Footer** (`ReportFooter.jsx`) — added a **return-policy** line.
- [x] Totals (subtotal / discount / grand total / paid / change) — already present in `ReceiptDialog`.
- [x] 80mm thermal layout — receipt dialog is already 320px / mono / xs text (thermal-friendly); unchanged.
- [ ] **Runtime verify (OPEN — user):** set Pharmacy Name/Address/License in Settings; make a sale; print —
      header shows pharmacy + license, each line shows strength + batch + expiry, footer shows return policy.

## Files changed
`server/controllers/settings.controller.js`, `interface/src/features/settings/{api/settingApi.js,components/SettingsForm.jsx}`,
`interface/src/components/{ReportHeader.jsx,ReportFooter.jsx}`,
`interface/src/pages/pos/components/ReceiptDialog.jsx`, `interface/src/pages/pos/Pos.jsx`.

## Acceptance
A completed sale prints an 80mm receipt with batch/expiry per line and the pharmacy header. ✅ (pending runtime print check)
