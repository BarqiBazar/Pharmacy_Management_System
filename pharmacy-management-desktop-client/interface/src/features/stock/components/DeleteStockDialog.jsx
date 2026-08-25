import { useState } from "react";
import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { Divider } from "primereact/divider";

export const DeleteStockDialog = ({ visible, stock, onHide, onDelete, isLoading }) => {
  const [reason, setReason] = useState("");
  const [isRequired, setIsRequired] = useState(false);

  const handleDelete = async () => {
    if (!reason.trim()) {
      setIsRequired(true);
      return;
    }

    try {
      await onDelete(reason.trim());
      setReason("");
      setIsRequired(false);
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  const handleHide = () => {
    setReason("");
    setIsRequired(false);
    onHide();
  };

  const dialogFooter = (
    <div className="flex justify-content-between">
      <Button
        label="Cancel"
        icon="pi pi-times"
        outlined
        onClick={handleHide}
        disabled={isLoading}
      />
      <Button
        label="Delete Stock"
        icon="pi pi-trash"
        severity="danger"
        onClick={handleDelete}
        loading={isLoading}
        disabled={!reason.trim()}
      />
    </div>
  );

  if (!stock) return null;

  return (
    <Dialog
      visible={visible}
      onHide={handleHide}
      header={
        <div className="flex align-items-center gap-2">
          <i className="pi pi-exclamation-triangle text-red-500"></i>
          <span>Delete Stock Item</span>
        </div>
      }
      footer={dialogFooter}
      style={{ width: '450px' }}
      modal
      closable={!isLoading}
    >
      <div className="confirmation-content">
        <Message
          severity="warn"
          text="This action cannot be undone. The stock item will be permanently deleted."
        />

        <Divider />

        <div className="mb-3">
          <h6 className="mb-2">Stock Details:</h6>
          <div className="grid">
            <div className="col-6">
              <strong>Product:</strong>
            </div>
            <div className="col-6">
              {stock.product?.name || 'Unknown Product'}
            </div>

            <div className="col-6">
              <strong>Batch:</strong>
            </div>
            <div className="col-6">
              {stock.batchNumber || 'N/A'}
            </div>

            <div className="col-6">
              <strong>Current Stock:</strong>
            </div>
            <div className="col-6">
              {stock.totalStock || 0} units
            </div>

            <div className="col-6">
              <strong>Distributor:</strong>
            </div>
            <div className="col-6">
              {stock.distributor?.title || 'Unknown Distributor'}
            </div>
          </div>
        </div>

        <Divider />

        <div className="field">
          <label htmlFor="delete-reason" className="font-semibold">
            Reason for Deletion <span className="text-red-500">*</span>
          </label>
          <InputTextarea
            id="delete-reason"
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (isRequired && e.target.value.trim()) {
                setIsRequired(false);
              }
            }}
            rows={3}
            placeholder="Please provide a reason for deleting this stock item..."
            className={isRequired ? "p-invalid" : ""}
            disabled={isLoading}
          />
          {isRequired && (
            <small className="p-error">Reason is required for stock deletion</small>
          )}
        </div>

        <Message
          severity="info"
          text="This deletion will be recorded in the stock history for audit purposes."
        />
      </div>
    </Dialog>
  );
};