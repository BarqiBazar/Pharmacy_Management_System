import { useMemo } from 'react';

export const useFormValidation = (selectedMedicines = [], selectedProcedures = []) => {
  const validation = useMemo(() => {
    // Medicine validation - only validate if medicine has any field filled
    const isAnyMedicineInvalid = selectedMedicines.some((med) => {
      // If all fields are empty, don't validate (allows empty rows)
      if (!med.stock_id && !med.dosageTimes && !med.unitType && !med.product_id) return false;
      // If any field is filled, all required fields must be filled
      return !med.stock_id || !med.dosageTimes || !med.unitType || !med.product_id;
    });

    // Procedure validation - only validate if procedure has any field filled
    const isAnyProcedureInvalid = selectedProcedures.some((proc) => {
      // If all fields are empty, don't validate (allows empty rows)
      if (!proc.id && !proc.type && !proc.fee && !proc.comments) return false;
      // If any field is filled, all required fields must be filled
      return !proc.id || !proc.type || proc.fee <= 0 || !proc.comments;
    });

    const nothingSelected = selectedMedicines.length === 0 && selectedProcedures.length === 0;
    const isSubmitDisabled = nothingSelected || isAnyProcedureInvalid || isAnyMedicineInvalid;

    return {
      isAnyMedicineInvalid,
      isAnyProcedureInvalid,
      nothingSelected,
      isSubmitDisabled,
      // Additional validation details
      medicineErrors: selectedMedicines.map((med, index) => {
        const errors = [];
        if (med.stock_id && !med.dosageTimes) errors.push('Dosage times required');
        if (med.stock_id && !med.unitType) errors.push('Unit type required');
        if (med.stock_id && med.quantity <= 0) errors.push('Quantity must be greater than 0');
        return { index, errors };
      }).filter(item => item.errors.length > 0),
      
      procedureErrors: selectedProcedures.map((proc, index) => {
        const errors = [];
        if (proc.id && !proc.type) errors.push('Procedure type required');
        if (proc.id && proc.fee <= 0) errors.push('Fee must be greater than 0');
        if (proc.id && !proc.comments) errors.push('Comments required');
        return { index, errors };
      }).filter(item => item.errors.length > 0)
    };
  }, [selectedMedicines, selectedProcedures]);

  return validation;
};
