import { Dialog } from "primereact/dialog";
import { DistributorForm } from "./DistributorForm";

export const EditDistributorDialog = ({
    visible,
    distributor,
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
            style={{ width: "550px" }}
            header="Edit Distributor Details"
            modal
            onHide={onHide}
            draggable={false}
        >
            <DistributorForm
                mode="edit"
                initialData={distributor}
                onSuccess={handleSuccess}
                onCancel={onHide}
            />
        </Dialog>
    );
};
