# Phase 5 — Customer Credit / Khata   ◐ (code complete 2026-07-24 — awaiting runtime verify · v1.1)

**Goal:** support "udhaar" — a customer's running balance, common in medical stores.

## Correction to the original plan
`paymentStatus` did **not** already exist on transactions (plan was wrong) — it's added here. The unused
`byCustomer` view keyed on `doc.customer` (never set) is superseded by a new credit view.

## Tasks
- [x] **paymentStatus + amountDue + customer** computed server-side in `createTransaction`
      (`transaction.controller.js`) from `patient_id` + `paidAmount` vs `grandTotal`. Walk-in is always `paid`.
- [x] **Ledger view** — `creditByUserAndCustomer` in `transaction.design.js`, keyed `[tenant(adminId), customer]`,
      emits only rows with `amountDue > 0`. (Auto-registers via `setupDesignDocs` view-diff on next server start.)
- [x] **Endpoints** — `GET /transactions/ledger/:customerId` (outstanding + credit txns) and
      `POST /transactions/receive-payment` `{customerId, amount}` (applies FIFO oldest-first, updates
      paidAmount/amountDue/paymentStatus). Guards walk-in and over-payment.
- [x] **API/hook** — `transactionApi.getCustomerLedger` / `receivePayment`; `useTransaction` wrappers.
- [x] **POS credit sale** — `ProcessPaymentDialog` now allows `paidAmount < grandTotal` **only for a named
      customer** (walk-in blocked), shows a red "Balance (Credit)" row + "Save on Credit (Khata)" button.
- [x] **Ledger UI** — `CustomerLedgerDialog.jsx` (outstanding badge, credit-txn table, "Receive payment"
      input) opened from a new **wallet** action in the Customers table (`PatientsDataTable.jsx`).
- [ ] **Runtime verify (OPEN — user):** sell on credit to a named customer → their ledger shows the balance;
      receive a partial payment → balance drops; balance persists across restart.

## Files changed
`server/controllers/transaction.controller.js`, `server/routes/transaction.routes.js`,
`server/designDocs/transaction.design.js`,
`interface/src/features/transaction/{api/transactionApi.js,hooks/useTransaction.js}`,
`interface/src/pages/pos/components/ProcessPaymentDialog.jsx`,
`interface/src/features/patients/components/{CustomerLedgerDialog.jsx (new),PatientsDataTable.jsx}`.

## Acceptance
Sell on credit to a named customer → outstanding rises; recording a payment lowers it; balance survives a restart. ✅ (pending runtime verify)
