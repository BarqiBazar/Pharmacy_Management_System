import { useState, useEffect, useContext } from "react";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputNumber } from "primereact/inputnumber";
import { Button } from "primereact/button";
import { useDistributor } from "../hooks/useDistributor";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

export const PaymentDialog = ({ visible, distributor, onHide }) => {
    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [selectedEntry, setSelectedEntry] = useState(null);
    const [payAmount, setPayAmount] = useState(0);

    const { payDistributor } = useDistributor();
    const { showGlobalToast } = useContext(GlobalToastContext);

    useEffect(() => {
        if (distributor?.ledger) {
            setLedgerEntries(distributor.ledger);
        }
    }, [distributor]);

    const handlePay = async () => {
        if (!selectedEntry || !payAmount) return;
        try {
            const response = await payDistributor({
                distributorId: distributor._id,
                stockId: selectedEntry.stockId,
                amount: payAmount,
            });

            // ✅ Show success from backend
            showGlobalToast({
                severity: "success",
                summary: "Payment Recorded",
                detail: response?.message || "Payment added successfully",
                life: 3000,
            });

            // Reset state
            setPayAmount(0);
            setSelectedEntry(null);

            // ✅ Close the dialog
            onHide?.();
        } catch (err) {
            console.error("Payment failed:", err);
            showGlobalToast({
                severity: "error",
                summary: "Error",
                detail: err?.response?.data?.message || "Failed to record payment",
                life: 4000,
            });
        }
    };

    const footer = (
        <div className="flex justify-end gap-2">
            <Button
                label="Close"
                icon="pi pi-times"
                severity="secondary"
                onClick={onHide}
            />
            <Button
                label="Pay"
                icon="pi pi-dollar"
                disabled={!payAmount || !selectedEntry}
                onClick={handlePay}
            />
        </div>
    );

    const totalPaid = selectedEntry
        ? selectedEntry.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0)
        : 0;
    const remaining = selectedEntry
        ? (Number(selectedEntry.totalAmount) || 0) - totalPaid
        : 0;

    return (
        <Dialog
            header="Distributor Payment"
            visible={visible}
            style={{ width: "50vw" }}
            position="top"
            modal
            onHide={onHide}
            footer={footer}
        >
            <div className="mb-4">
                <label className="block font-medium mb-2">Select Batch</label>
                <Dropdown
                    value={selectedEntry}
                    options={ledgerEntries}
                    optionLabel="batchNumber"
                    itemTemplate={(entry) => (
                        <div>
                            {entry.batchNumber} -{" "}
                            {new Date(entry.createdAt).toLocaleDateString()}
                        </div>
                    )}
                    onChange={(e) => setSelectedEntry(e.value)}
                    placeholder="Select batch"
                    className="w-full"
                />
            </div>

            {selectedEntry && (
                <>
                    <h4 className="font-semibold mb-2">Ledger Details</h4>
                    <p>
                        Total Payable: <b>{selectedEntry.totalAmount}</b>
                    </p>
                    <p>
                        Total Paid: <b>{totalPaid}</b>
                    </p>
                    <p>
                        Remaining: <b>{remaining}</b>
                    </p>

                    <div className="my-3">
                        <label className="block font-medium mb-2">Enter Payment</label>
                        <InputNumber
                            value={payAmount}
                            onValueChange={(e) => setPayAmount(e.value)}
                            placeholder="Amount"
                            min={0}
                            mode="decimal"
                            minFractionDigits={2}
                            maxFractionDigits={2}
                            className="w-full"
                        />
                    </div>

                    <h5 className="font-semibold mt-4">Payment History</h5>
                    <DataTable value={selectedEntry.payments} stripedRows>
                        <Column
                            field="amount"
                            header="Amount"
                            body={(row) => `$${row.amount}`}
                        />
                        <Column
                            field="date"
                            header="Date"
                            body={(row) => new Date(row.date).toLocaleString()}
                        />
                    </DataTable>
                </>
            )}
        </Dialog>
    );
};
