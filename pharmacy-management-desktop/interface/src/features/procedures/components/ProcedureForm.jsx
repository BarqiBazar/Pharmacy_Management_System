import { useState, useContext, useEffect } from "react";
import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { useProcedure } from "../hooks/useProcedure";
import { GlobalToastContext } from "@/providers/GlobalToastProvider";

export const ProcedureForm = ({
  initialData,
  onSuccess,
  onCancel,
  mode = "create",
}) => {
  const { createProcedure, updateProcedure, isLoading } = useProcedure();

  const [formData, setFormData] = useState({
    procedureName: initialData?.name || "",
    procedureTypes: initialData?.types?.join(", ") || "",
    procedureFees: initialData?.fees?.join(" | ") || "",
  });

  const [isValid, setIsValid] = useState(true); // To track form validity
  const { showGlobalToast } = useContext(GlobalToastContext);

  useEffect(() => {
    // Convert input values to arrays
    const typesArray = formData.procedureTypes
      ? formData.procedureTypes.split(",").map((type) => type.trim())
      : [];

    const feesArray = formData.procedureFees
      ? formData.procedureFees
          .split("|")
          .map((fee) => fee.trim())
          .filter((fee) => !isNaN(fee) && fee !== "")
      : [];

    // Check if both arrays have equal length
    setIsValid(typesArray.length === feesArray.length);
  }, [formData.procedureTypes, formData.procedureFees]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValid) return;

    try {
      const typesArray = formData.procedureTypes
        .split(",")
        .map((type) => type.trim());

      const feesArray = formData.procedureFees
        .split("|")
        .map((fee) => fee.trim())
        .filter((fee) => !isNaN(fee) && fee !== "")
        .map(Number);

      const payload = {
        name: formData.procedureName,
        types: typesArray,
        fees: feesArray,
      };

      let response;
      if (mode === "edit") {
        response = await updateProcedure(initialData?._id, payload);
      } else {
        response = await createProcedure(payload);
      }

      showGlobalToast({
        severity: "success",
        summary: "Success",
        detail: `${response?.message}`,
        life: 3000,
      });

      setFormData({
        procedureName: "",
        procedureTypes: "",
        procedureFees: "",
      });

      onSuccess?.();
    } catch (error) {
      console.error("Failed to save procedure", error);
      showGlobalToast({
        severity: "error",
        summary: "Error",
        detail: "Failed to save procedure",
      });
    }
  };

  const handleChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
  };

  return (
    <div className="w-full">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Procedure Name */}
        <div className="mb-3">
          <label htmlFor="procedureName" className="block text-900 font-medium mb-2">
            Procedure Name
          </label>
          <InputText
            id="procedureName"
            type="text"
            placeholder="Procedure Name"
            className="w-full mb-3"
            value={formData.procedureName}
            onChange={(e) => handleChange("procedureName", e.target.value)}
            required
          />
        </div>

        {/* Procedure Types */}
        <div className="mb-3">
          <label htmlFor="procedureTypes" className="block text-900 font-medium mb-2">
            Procedure Types
          </label>
          <InputTextarea
            autoResize
            id="procedureTypes"
            placeholder="Enter procedure types separated by commas (e.g., HydraFacial, Laser Hair Removal)"
            className="w-full mb-3"
            value={formData.procedureTypes}
            onChange={(e) => handleChange("procedureTypes", e.target.value)}
            rows={3}
            cols={30}
            required
          />
        </div>

        {/* Procedure Fees */}
        <div className="mb-3">
          <label htmlFor="procedureFees" className="block text-900 font-medium mb-2">
            Procedure Fees
          </label>
          <InputTextarea
            autoResize
            id="procedureFees"
            placeholder="Enter fees separated by | (e.g., 500 | 1000 | 1500)"
            className="w-full mb-3"
            value={formData.procedureFees}
            onChange={(e) => {
              const filteredValue = e.target.value.replace(/[^0-9|]/g, ""); // Allow only numbers and '|'
              handleChange("procedureFees", filteredValue);
            }}
            rows={2}
            cols={30}
            required
          />
        </div>

        {/* Validation Error Message */}
        {!isValid && (
          <div className="text-red-500 text-sm mb-3">
            The number of procedure types must match the number of fees.
          </div>
        )}

        {/* Submit and Cancel Buttons */}
        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              label="Cancel"
              className="p-button-secondary"
              onClick={onCancel}
              disabled={isLoading}
              size="small"
            />
          )}
          <Button
            type="submit"
            label={mode === "edit" ? "Save Changes" : "Create Procedure"}
            icon={mode === "edit" ? "pi pi-check" : "pi pi-plus"}
            className="p-button-primary"
            loading={isLoading}
            disabled={isLoading || !isValid} // Disable button if lengths don't match
            size="small"
          />
        </div>
      </form>
    </div>
  );
};
