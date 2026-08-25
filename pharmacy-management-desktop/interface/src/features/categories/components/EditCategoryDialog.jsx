import { Dialog } from "primereact/dialog";
import { CategoryForm } from "./CategoryForm";

export const EditCategoryDialog = ({
  visible,
  category,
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
      header="Edit Category"
      modal
      onHide={onHide}
      draggable={false}
    >
      <CategoryForm
        mode="edit"
        initialData={category}
        onSuccess={handleSuccess}
        onCancel={onHide}
      />
    </Dialog>
  );
};
