import { Dialog } from "primereact/dialog";
import  DoctorForm  from "./DoctorForm";

export const EditDoctorDialog = ({
  visible,
  doctor,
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
      style={{ width: "450px" }}
      header="Edit Doctor"
      modal
      onHide={onHide}
      draggable={false}
    >
      <DoctorForm
        mode="edit"
        initialData={doctor}
        onSuccess={handleSuccess}
        onCancel={onHide}
      />
    </Dialog>
  );
};
