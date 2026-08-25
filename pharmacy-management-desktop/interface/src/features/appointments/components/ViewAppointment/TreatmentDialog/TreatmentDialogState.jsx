import { useState, useCallback } from 'react';

export const useTreatmentDialogState = () => {
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [selectedProcedures, setSelectedProcedures] = useState([]);
  const [doctorComment, setDoctorComment] = useState('');
  const [diseaseDialogVisible, setDiseaseDialogVisible] = useState(false);

  const resetState = useCallback(() => {
    setSelectedMedicines([]);
    setSelectedProcedures([]);
    setDoctorComment('');
    setDiseaseDialogVisible(false);
  }, []);

  const addMedicine = useCallback(() => {
    setSelectedMedicines(prev => [...prev, {
      stock_id: '',
      dosageTimes: '',
      unitType: 'product',
      product_id: '',
      quantity: 1,
    }]);
  }, []);

  const removeMedicine = useCallback((index) => {
    setSelectedMedicines(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateMedicine = useCallback((index, updates) => {
    setSelectedMedicines(prev => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  }, []);

  const addProcedure = useCallback(() => {
    setSelectedProcedures(prev => [...prev, {
      id: '',
      type: '',
      fee: 0,
      comments: ''
    }]);
  }, []);

  const removeProcedure = useCallback((index) => {
    setSelectedProcedures(prev => prev.filter((_, i) => i !== index));
  }, []);

  const updateProcedure = useCallback((index, updates) => {
    setSelectedProcedures(prev => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  }, []);

  return {
    selectedMedicines,
    selectedProcedures,
    doctorComment,
    diseaseDialogVisible,
    setSelectedMedicines,
    setSelectedProcedures,
    setDoctorComment,
    setDiseaseDialogVisible,
    resetState,
    addMedicine,
    removeMedicine,
    updateMedicine,
    addProcedure,
    removeProcedure,
    updateProcedure
  };
};