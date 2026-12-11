// src/components/ProcessPaymentDialog.jsx
import React from "react";
import { Dialog } from "primereact/dialog";
import { InputNumber } from "primereact/inputnumber";
import { Button } from "primereact/button";

export const MAX_OVER_PAYMENT = 5000;
const NOTES = [10, 20, 50, 100, 500, 1000, 5000];

const ProcessPaymentDialog = ({
  preTransactionDialog,
  setPreTransactionDialog,
  transactionDetails,
  handleDiscountChange,
  handleServiceFeeChange,
  handleFeeChange,
  handlePaidAmountChange,
  procedures,
  processTransaction,
}) => {
  // Phase 5 (khata): allow a credit sale (paid < total) only for a NAMED customer.
  const isWalkIn =
    !transactionDetails?.patient_id || transactionDetails?.patient_id === "walk-in";
  const amountDue = Math.max(
    0,
    (Number(transactionDetails?.grandTotal) || 0) - (Number(transactionDetails?.paidAmount) || 0)
  );
  const blockCredit = amountDue > 0 && isWalkIn; // can't put a balance on walk-in

  return (
    <Dialog
      header="Process Payment"
      visible={preTransactionDialog}
      style={{ width: "50rem" }}
      modal
      onHide={() => setPreTransactionDialog(false)}
      position="top"
      draggable={false}
    >
      <div className="flex justify-between items-center gap-4 mb-4">
        <div className="w-full">
          <label htmlFor="discount">Discount</label>
          <InputNumber
            id="discount"
            value={transactionDetails?.discount}
            className="w-full p-inputtext-sm"
            onChange={handleDiscountChange}
            min={0}
          />
        </div>

        <div className="w-full">
          <label htmlFor="serviceFee">Service Fee</label>
          <InputNumber
            id="serviceFee"
            value={transactionDetails.serviceFee}
            className="w-full p-inputtext-sm"
            onChange={handleServiceFeeChange}
            min={0}
          />
        </div>
      </div>

      <div className="flex justify-center items-center gap-4 mb-4">
        <div className="w-full">
          <label htmlFor="fee">Fee</label>
          <InputNumber
            id="fee"
            value={transactionDetails.fee}
            onChange={handleFeeChange}
            className="w-full p-inputtext-sm"
            min={0}
            size="small"
          />
        </div>
        <div className="w-full">
          <label htmlFor="customerPaid">Paid Amount</label>
          <InputNumber
            id="customerPaid"
            value={transactionDetails?.paidAmount}
            onChange={handlePaidAmountChange}
            className="w-full p-inputtext-sm"
            min={0}
          />
        </div>
      </div>
      {/* Cash notes: each click adds that note to the paid amount */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {NOTES.map((note) => {
          const next = (transactionDetails?.paidAmount || 0) + note;
          return (
            <Button
              key={note}
              type="button"
              label={`Rs ${note}`}
              size="small"
              outlined
              disabled={next > (transactionDetails?.grandTotal || 0) + MAX_OVER_PAYMENT}
              onClick={() => handlePaidAmountChange({ value: next })}
            />
          );
        })}
        <Button
          type="button"
          label="Exact"
          size="small"
          severity="secondary"
          onClick={() => handlePaidAmountChange({ value: transactionDetails?.grandTotal || 0 })}
        />
        <Button
          type="button"
          label="Clear"
          size="small"
          severity="secondary"
          text
          onClick={() => handlePaidAmountChange({ value: 0 })}
        />
      </div>
      <hr />
      {/* Procedures Table */}
      {procedures?.length > 0 && (
        <fieldset className="p-2 border rounded-sm">
          <legend className="text-lg font-semibold">Procedures</legend>
          <table className="w-full text-sm border border-collapse">
            <thead className="bg-gray-100">
              <tr>
                <th className="text-left p-2 border">#</th>
                <th className="text-left p-2 border">Name</th>
                <th className="text-left p-2 border">Type</th>
                <th className="text-right p-2 border">
                  Fee (PKR)
                </th>
              </tr>
            </thead>
            <tbody>
              {procedures.map((procedure, index) => (
                <tr key={procedure.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                  <td className="p-2 border ">{index + 1}</td>
                  <td className="p-2 border ">
                    {procedure.name}
                  </td>
                  <td className="p-2 border ">
                    {procedure.type}
                  </td>
                  <td className="p-2 text-right border ">
                    {new Intl.NumberFormat("en-PK", {
                      style: "currency",
                      currency: "PKR",
                    }).format(procedure.fee || 0)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
      )}

      <hr />

      {/* Transaction Summary Table */}
      <fieldset className="p-2 border rounded-sm">
        <legend className="text-lg font-semibold">Transaction Summary</legend>
        <table className="w-full text-sm border border-gray-300 rounded">
          <tbody>
            <tr className="border-b">
              <td className="p-2 font-medium border">Procedures Total</td>
              <td className="p-2 text-right border">
                {new Intl.NumberFormat("en-PK", {
                  style: "currency",
                  currency: "PKR",
                }).format(
                  (procedures || []).reduce((total, p) => total + (p.fee || 0), 0)
                )}
              </td>
            </tr>
            <tr className="border-b">
              <td className="p-2 font-medium border">Items Total</td>
              <td className="p-2 text-right border">
                {new Intl.NumberFormat("en-PK", {
                  style: "currency",
                  currency: "PKR",
                }).format(transactionDetails?.subTotal || 0)}
              </td>
            </tr>
            <tr>
              <td className="p-2 font-semibold text-base border">Grand Total</td>
              <td className="p-2 text-right font-semibold text-base border">
                {new Intl.NumberFormat("en-PK", {
                  style: "currency",
                  currency: "PKR",
                }).format(transactionDetails?.grandTotal || 0)}
              </td>
            </tr>
            {amountDue > 0 && (
              <tr className="border-t">
                <td className="p-2 font-semibold text-base border text-red-600">
                  Balance (Credit)
                </td>
                <td className="p-2 text-right font-semibold text-base border text-red-600">
                  {new Intl.NumberFormat("en-PK", {
                    style: "currency",
                    currency: "PKR",
                  }).format(amountDue)}
                </td>
              </tr>
            )}
            {transactionDetails?.change > 0 && (
              <tr className="border-t">
                <td className="p-2 font-semibold text-base border text-green-600">
                  Change to Return
                </td>
                <td className="p-2 text-right font-semibold text-base border text-green-600">
                  {new Intl.NumberFormat("en-PK", {
                    style: "currency",
                    currency: "PKR",
                  }).format(transactionDetails.change)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </fieldset>

      <hr />

      <div className="text-center mt-4">
        {blockCredit && (
          <p className="text-red-600 text-sm mb-2">
            Select a customer to sell on credit — a walk-in sale must be paid in full.
          </p>
        )}
        <Button
          label={amountDue > 0 && !isWalkIn ? "Save on Credit (Khata)" : "Process Transaction"}
          icon="pi pi-money-bill"
          onClick={processTransaction}
          className="mx-auto"
          size="small"
          disabled={blockCredit}
        />
      </div>
    </Dialog>
  );
};

export default ProcessPaymentDialog;
