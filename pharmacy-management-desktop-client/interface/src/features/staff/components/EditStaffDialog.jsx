import { Dialog } from "primereact/dialog";
import { StaffForm } from "./StaffForm";

export const EditStaffDialog = ({
    visible,
    staff,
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
            style={{ width: "70rem" }}
            header="Edit Staff Details"
            modal
            onHide={onHide}
            draggable={false}
        >
            <StaffForm
                key={staff?._id}
                mode="edit"
                initialData={staff}
                onSuccess={handleSuccess}
                onCancel={onHide}
            />
        </Dialog>
    );
};
