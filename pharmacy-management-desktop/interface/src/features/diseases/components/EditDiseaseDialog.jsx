import { Dialog } from "primereact/dialog";
import { DiseaseForm } from "./DiseaseForm";

export const EditDiseaseDialog = ({
  visible,
  disease,
  onHide,
  onSuccess,
}) => {
  const handleSuccess = () => {
    onSuccess?.();
    onHide();
  };

  return (
    <Dialog
      visible={visible}
      // style={} // wider to fit new split pane
      header="Edit Disease"
      modal
      maximizable
      position="top"
      onHide={onHide}
      draggable={false}
      resizable={false}
    >
      <DiseaseForm
        mode="edit"
        initialData={disease}
        onSuccess={handleSuccess}
        onCancel={onHide}
      />
    </Dialog>
  );
};
