import { Dialog } from "primereact/dialog";
import { AppointmentForm } from "./AppointmentForm"; // Replace with your actual appointment form component

export const EditAppointmentDialog = ({
    visible,
    appointment,
    onHide,
    onSave,
}) => {
    return (
        <Dialog
            visible={visible}
            style={{ width: "100%", height: "100%", borderRadius: "12px" }}
            header="Edit Appointment Details"
            modal
            maximizable
            position="top"
            onHide={onHide}
            draggable={false}
        >
            <AppointmentForm
                mode="edit"
                initialData={appointment}
                onSuccess={() => { onSave?.(); onHide(); }}
                onCancel={onHide}
            />
        </Dialog>
    );
};
