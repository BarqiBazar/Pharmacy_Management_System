import React from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { ReceiptBody } from "@/components/ReceiptBody";

const ReceiptDialog = ({
  transactionDialog,
  setTransactionDialog,
  receiptRef,
  transactionDetails,
  allPatients,
  procedures,
  calculateItemPrice,
  printRecipt,
}) => {

  return (
    <Dialog
      header="Transaction Summary"
      visible={transactionDialog}
      style={{ width: "320px" }}
      modal
      onHide={() => {
        setTransactionDialog(false);
      }}
      className="animate-top"
      draggable={false}
    >
      {transactionDetails && (
        <div ref={receiptRef} className="receipt m-0 p-0 w-full">
          <ReceiptBody
            sale={transactionDetails}
            customer={
              <>
                {transactionDetails.patient_id === "walk-in"
                ? (transactionDetails.patient_name && transactionDetails.patient_name !== "Walk-in"
                    ? transactionDetails.patient_name
                    : "Walk-In")
                : (() => {
                    const found = allPatients?.find(p => p._id === transactionDetails.patient_id);
                    const name = found?.name || transactionDetails.patient_name || "Unknown";
                    return (
                      <>
                        {name}
                        {found?.patient_id && (
                          <span className="ml-2 text-gray-500">(ID: {found.patient_id})</span>
                        )}
                      </>
                    );
                  })()}
              </>
            }
            items={transactionDetails.items?.map((item) => ({
              key: item._id,
              name: item.product_name,
              qty: item.unitType === "subUnit" ? `${item.quantity} pcs` : item.quantity,
              price: item.unitType === "subUnit" ? item.retailPrice / item.product_packing : item.retailPrice,
              total: Math.round(calculateItemPrice(item)),
            }))}
            procedures={procedures}
            paid={transactionDetails.paidAmount}
            due={Math.ceil(transactionDetails.grandTotal || 0) - (transactionDetails.paidAmount || 0)}
          />

          <Button
            label="Print Receipt"
            className="w-full"
            size="small"
            onClick={printRecipt}
          />
        </div>
      )}
    </Dialog>
  );
};

export default ReceiptDialog;
