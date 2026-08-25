import { useEffect, useState, useContext, useCallback } from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { Button } from "primereact/button";
import { Tag } from "primereact/tag";

import { useTransaction } from "@/features/transaction/hooks/useTransaction";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

/**
 * Phase 5 (khata) — per-customer credit ledger + "receive payment".
 */
const money = (n) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(Number(n) || 0);

export const CustomerLedgerDialog = ({ visible, customer, onHide }) => {
  const { getCustomerLedger, receivePayment, isLoading } = useTransaction();
  const { showGlobalToast } = useContext(GlobalToastContext);

  const [ledger, setLedger] = useState(null);
  const [payAmount, setPayAmount] = useState(null);

  const load = useCallback(async () => {
    if (!customer?._id) return;
    try {
      const res = await getCustomerLedger(customer._id);
      setLedger(res);
    } catch (error) {
      console.error(error);
      setLedger(null);
      showGlobalToast({ severity: "error", summary: "Error", detail: "Failed to load ledger", life: 3000 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer?._id]);

  useEffect(() => {
    if (visible) {
      setPayAmount(null);
      load();
    }
  }, [visible, load]);

  const outstanding = Number(ledger?.outstanding) || 0;

  const handleReceive = async () => {
    const amt = Number(payAmount) || 0;
    if (amt <= 0) {
      showGlobalToast({ severity: "warn", summary: "Enter amount", detail: "Enter a positive amount.", life: 3000 });
      return;
    }
    if (amt > outstanding) {
      showGlobalToast({
        severity: "warn",
        summary: "Too much",
        detail: `Amount exceeds outstanding balance (${money(outstanding)}).`,
        life: 3000,
      });
      return;
    }
    try {
      const res = await receivePayment(customer._id, amt);
      showGlobalToast({
        severity: "success",
        summary: "Payment recorded",
        detail: `${money(res?.applied)} received. New balance: ${money(res?.outstanding)}.`,
        life: 4000,
      });
      setPayAmount(null);
      await load();
    } catch (error) {
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: error?.response?.data?.message || "Failed to record payment",
        life: 4000,
      });
    }
  };

  const statusBody = (row) => {
    const sev = row.paymentStatus === "unpaid" ? "danger" : "warning";
    return <Tag severity={sev} value={(row.paymentStatus || "").toUpperCase()} />;
  };

  const dateBody = (row) => (row.createdAt ? String(row.createdAt).split("T")[0] : "—");

  return (
    <Dialog
      header={`Ledger — ${customer?.name || "Customer"}${customer?.patient_id ? ` (${customer.patient_id})` : ""}`}
      visible={visible}
      style={{ width: "50rem" }}
      modal
      position="top"
      draggable={false}
      onHide={onHide}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div
          className={`px-4 py-3 rounded border ${
            outstanding > 0
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-green-50 border-green-200 text-green-700"
          }`}
        >
          <div className="text-sm font-medium">Outstanding balance</div>
          <div className="text-2xl font-bold">{money(outstanding)}</div>
        </div>

        <div className="flex items-end gap-2">
          <div>
            <label htmlFor="payAmount" className="block text-sm font-medium mb-1">
              Receive payment
            </label>
            <InputNumber
              id="payAmount"
              value={payAmount}
              onValueChange={(e) => setPayAmount(e.value)}
              mode="currency"
              currency="PKR"
              locale="en-PK"
              min={0}
              max={outstanding}
              disabled={outstanding <= 0}
              className="p-inputtext-sm"
            />
          </div>
          <Button
            label="Receive"
            icon="pi pi-check"
            size="small"
            loading={isLoading}
            disabled={outstanding <= 0}
            onClick={handleReceive}
          />
        </div>
      </div>

      <DataTable
        value={ledger?.transactions || []}
        loading={isLoading}
        showGridlines
        emptyMessage="No outstanding credit for this customer."
        paginator={(ledger?.transactions?.length || 0) > 10}
        rows={10}
      >
        <Column field="orderNumber" header="Order #" />
        <Column header="Date" body={dateBody} />
        <Column header="Total" body={(r) => money(r.grandTotal)} />
        <Column header="Paid" body={(r) => money(r.paidAmount)} />
        <Column header="Due" body={(r) => money(r.amountDue)} />
        <Column header="Status" body={statusBody} />
      </DataTable>
    </Dialog>
  );
};
