import { Dialog } from "primereact/dialog";
import { StockForm } from "./StockForm";

export const EditStockDialog = ({
    visible,
    stock,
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
            header="Edit Stock Details"
            modal
            onHide={onHide}
            draggable={false}
        >
            <StockForm
                mode="edit"
                initialData={stock}
                onSuccess={handleSuccess}
                onCancel={onHide}
            />
        </Dialog>
    );
};
