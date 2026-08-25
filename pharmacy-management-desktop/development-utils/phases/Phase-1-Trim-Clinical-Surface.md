# Phase 1 — Trim the Clinical Surface   ◐ (code complete 2026-07-24 — awaiting runtime verify)

**Goal:** hide the pure-clinic modules a medical store doesn't sell, without breaking builds.
**Decision:** hide, don't delete — gate behind nav removal so code survives for future verticals.

## Tasks
- [x] Removed Appointments/Doctors/Diseases/Procedures entries from the nav (`Navbar.jsx`).
- [x] Renamed the "Clinic Operations" group → **"Customers"**; moved it after Inventory.
- [x] Repurposed **Patients → Customers** at the nav level ("Add Customer" / "View Customers"), data model unchanged.
- [x] Relabeled the Customers page: title "Customers", "Customers Count", columns (Customer ID / Name / Phone Number), "Add Customer" heading, error toast.
- [x] Removed the clinical **"View Appointments"** row action from the Customers table.
- [x] Left routes mounted in `main.jsx` + server routes in `index.js` (reachable only by direct URL, permission-guarded) — preserved for future verticals.
- [ ] **Runtime verify (OPEN — user):** `npm run build-interface` succeeds; nav shows only pharmacy modules; Customers CRUD works; no dead links/console errors.

## Files changed
- `interface/src/components/Navbar.jsx` — nav group swap, logo fallback "Clinic" → "Pharmacy".
- `interface/src/features/patients/components/PatientsDataTable.jsx` — labels + removed appointments action.
- `interface/src/pages/patients/create.jsx` — heading.

## Notes / deliberately left
- `getPlural` irregular-plural map in `Navbar.jsx` still lists doctor/disease/appointment/procedure — harmless lookup data, not nav entries.
- `ViewAppointmentsDialog` import + `viewAppointments` state remain in the table but are now unreachable (dead, harmless). Full removal deferred.
- Route definitions + `features/{appointments,doctors,diseases,procedures}` folders untouched (hide-don't-delete).

## Acceptance
Nav shows only pharmacy-relevant modules; app builds and runs; no dead links; Patients now reads as Customers.
