import { useState, useContext } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { InputMask } from "primereact/inputmask";
import { usePatient } from "../hooks/usePatient";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";


/**
 * CategoryForm component that handles both creation and editing
 */
export const PatientForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create", // 'create' or 'edit'
}) => {
  const [formData, setFormData] = useState({
    patientName: initialData?.name || "",
    patientPhone: initialData?.phone || null,
  });

  const {showGlobalToast} = useContext(GlobalToastContext)

  const { isLoading, createPatient, updatePatient } = usePatient();

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      let createdPatient = null;

      if (mode === "edit" && initialData?._id) {
        let response = await updatePatient(initialData._id, formData);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      } else {
        let response = createdPatient = await createPatient(formData);
        showGlobalToast({
          severity: 'success',
          summary: 'Success',
          detail: `${response?.message}`,
          life: 3000,
        });
      }

      setFormData({
        patientName: "",
        patientPhone: null,
      });

      onSuccess?.(createdPatient); // Pass the created patient to the parent component
    } catch (error) {
      showGlobalToast({
        severity: 'error',
        summary: 'Error',
        detail: `${error?.response?.data?.message}`,
        life: 3000,
      });
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit}>
        <div className="p-field mb-3">
          <label htmlFor="newPatientName" className="font-semibold">
            Patient Name
          </label>
          <InputText
            id="newPatientName"
            name="patientName"
            value={formData.patientName}
            className="w-full"
            onChange={(e) =>
              setFormData({ ...formData, patientName: e.target.value })
            }
            placeholder="Enter patient name"
            required
          />
        </div>
        <div className="p-field mb-3">
          <label htmlFor="newPatientPhoneNumber">Phone Number</label>
          <InputMask
            id="newPatientPhoneNumber"
            name="patientPhone"
            value={formData.patientPhone}
            onChange={(e) =>
              setFormData({ ...formData, patientPhone: e.value })
            }
            mask="9999-9999999"
            placeholder="9999-9999999"
            required
            className="w-full"
          />
        </div>
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              outlined
              icon="pi pi-times"
              onClick={onCancel}
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Patient"}
            icon={mode === "edit" ? "pi pi-check" : ""}
            loading={isLoading}
            disabled={isLoading}
          />
        </div>
      </form>
    </div>
  );
};
