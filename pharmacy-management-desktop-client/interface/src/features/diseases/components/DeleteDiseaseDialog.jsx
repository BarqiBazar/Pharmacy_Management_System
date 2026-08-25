import { Dialog } from "primereact/dialog";
import { Button } from "primereact/button";

export const DeleteDiseaseDialog = ({
  visible,
  disease,
  onHide,
  onDelete,
  isLoading,
}) => {
  const footer = (
    <div className="flex gap-2">
      <Button
        severity="secondary"
        label="Cancel"
        icon="pi pi-times"
        onClick={onHide}
        outlined
      />
      <Button
        severity="danger"
        label="Delete"
        icon="pi pi-check"
        onClick={onDelete}
        loading={isLoading}
      />
    </div>
  );

  return (
    <Dialog
      visible={visible}
      style={{ width: "420px" }}
      header="Confirm Deletion"
      modal
      footer={footer}
      onHide={onHide}
      draggable={false}
    >
      <p className="m-0">
        Are you sure you want to delete the disease{" "}
        <strong>{disease?.name || disease?.diseaseName || "Untitled"}</strong>?
      </p>
    </Dialog>
  );
};
