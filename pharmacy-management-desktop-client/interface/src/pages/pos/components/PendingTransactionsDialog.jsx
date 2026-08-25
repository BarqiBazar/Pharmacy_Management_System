import React from "react";
import { Dialog } from "primereact/dialog";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { Button } from "primereact/button";

const PendingTransactionsDialog = ({
  pendingDialogVisible,
  setPendingDialogVisible,
  pendingTransactions,
  addPendingTransactionToCart,
  removePendingTransactionFromPending,
  canRemovePending = false,
}) => {
  return (
    <Dialog
      header="Pending Transactions"
      visible={pendingDialogVisible}
      style={{ width: "50rem" }}
      modal
      onHide={() => setPendingDialogVisible(false)}
      position="top"
      draggable={false}
    >
      {pendingTransactions?.length > 0 ? (
        <DataTable value={pendingTransactions}>
          <Column field="patient_ref" header="Patient ID" />
          <Column field="patient_name" header="Patient Name" />
          <Column
            header="Add to Cart"
            body={(rowData) => (
              <Button
                tooltip="Add to Cart"
                icon="pi pi-shopping-cart"
                onClick={() => addPendingTransactionToCart(rowData)}
              />
            )}
          />
          {canRemovePending && (
            <Column
              header="Remove"
              body={(rowData) => (
                <Button
                  severity="danger"
                  tooltip="Remove from Pending"
                  icon="pi pi-times"
                  onClick={() => removePendingTransactionFromPending(rowData._id)}
                />
              )}
            />
          )}
        </DataTable>
      ) : (
        <p>No pending transactions found.</p>
      )}
    </Dialog>
  );
};

export default PendingTransactionsDialog;
