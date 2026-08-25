import { Dialog } from "primereact/dialog";
import { ProductForm } from "./ProductForm";

export const EditProductDialog = ({
    visible,
    product,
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
            style={{ maxWidth: "70rem" }}
            header="Edit Product Details"
            modal
            onHide={onHide}
            draggable={false}
        >
            <ProductForm
                mode="edit"
                initialData={product}
                onSuccess={handleSuccess}
                onCancel={onHide}
            />
        </Dialog>
    );
};
