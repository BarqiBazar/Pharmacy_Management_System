import { Dialog } from "primereact/dialog";
import { ProcedureForm } from "./ProcedureForm";

export const EditProcedureDialog = ({
    visible,
    procedure,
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
            header="Edit Procedure Details"
            modal
            onHide={onHide}
            draggable={false}
        >
            <ProcedureForm
                mode="edit"
                initialData={procedure}
                onSuccess={handleSuccess}
                onCancel={onHide}
            />
        </Dialog>
    );
};
