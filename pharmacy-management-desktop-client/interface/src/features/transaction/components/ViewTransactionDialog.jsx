import React from "react";
import { Dialog } from "primereact/dialog";
import { calculateItemPrice } from "@/utils/priceCalculations";
import { ReceiptBody } from "@/components/ReceiptBody";
import { Button } from "primereact/button";

import { printReceipt } from "../../../utils/printReceipt";

export const ViewTransactionsDialog = ({ visible, transaction, onHide }) => {
  return (
    <Dialog
      visible={visible}
      style={{ width: "320px" }}
      header="Transaction Summary"
      onHide={onHide}
      modal
      draggable={false}
      className="animate-top"
    >
      {visible ? (
        <div className="receipt m-0 p-0 w-full">
          <ReceiptBody
            sale={transaction}
            customer={
              <>
                {transaction?.patient_id === "walk-in"
                ? (
                  <span className="font-semibold">
                    {(transaction?.patient_name && transaction.patient_name !== "Walk-in")
                      ? transaction.patient_name
                      : "Walk-In"}
                  </span>
                )
                : (
                  <span className="font-semibold">
                    {transaction?.patient_ref ? `(ID: ${transaction.patient_ref})` : ""}
                    {" "}
                    {transaction?.patient_name || "Unknown Patient"}
                  </span>
                )}
              </>
            }
            items={transaction?.items?.map((item) => ({
              key: item._cartId || item._id,
              name: item.product_name,
              qty: item.unitType === "subUnit" ? `${item.quantity} pcs` : item.quantity,
              price: item.unitType === "subUnit" ? item.retailPrice / item.product_packing : item.retailPrice || item.price,
              total: Math.round(calculateItemPrice(item)),
            }))}
            procedures={transaction?.procedures}
            /* Later khata payments raise paidAmount; cashReceived includes the change given. */
            paid={Math.max(transaction?.cashReceived || 0, transaction?.paidAmount || 0)}
            due={transaction?.amountDue}
          >
            {transaction?.refunds && transaction.refunds.length > 0 && (
              <fieldset className="p-1 border rounded-sm">
                <legend className="text-sm font-semibold">Refunds</legend>
                <ul className="text-xs space-y-1">
                  {transaction.refunds.map((r) => (
                    <li key={r.refundId}>
                      {new Date(r.createdAt).toLocaleString("en-PK")} –{" "}
                      {new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR" }).format(r.refundTotal)}{" "}
                      ({r.items.length} items)
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
            {transaction?.deletedByUser && (
              <p className="text-xs m-0 p-0 w-full text-red-600 text-center">
                <strong> Deleted By:</strong> {transaction?.deletedByUser?.name}
              </p>
            )}
          </ReceiptBody>
          <Button
            label="Print Receipt"
            className="w-full"
            size="small"
            onClick={printReceipt}
          />
        </div>
      ) : (
        <p>Loading transaction...</p>
      )}
    </Dialog>
  );
};

export default ViewTransactionsDialog;