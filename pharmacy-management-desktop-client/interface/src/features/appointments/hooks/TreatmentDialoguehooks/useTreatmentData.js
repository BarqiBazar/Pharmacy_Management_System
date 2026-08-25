// hooks/useTreatmentData.js
import { useState, useCallback } from 'react';
import { useTransaction } from '@/features/transaction/hooks/useTransaction';
import { useAppointment } from '@/features/appointments/hooks/useAppointment';

export const useTreatmentData = (showGlobalToast, onSuccess) => {
  const [loading, setLoading] = useState(false);
  const [patientAppointments, setPatientAppointments] = useState([]);
  
  const { createPendingTransaction } = useTransaction();
  const { updateAppointment, getAppointmentsByPatientId } = useAppointment();

  const loadPatientAppointments = useCallback(async (patientId) => {
    if (!patientId) return;
    
    try {
      setLoading(true);
      const results = await getAppointmentsByPatientId(patientId);
      setPatientAppointments(results || []);
    } catch (error) {
      console.error('Failed to load patient appointments:', error);
      setPatientAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [getAppointmentsByPatientId]);

  const completeTreatment = useCallback(async (treatmentData) => {
    const { appointmentId, medicines, doctorComment, procedures } = treatmentData;
    
    try {
      setLoading(true);
      
      const appointmentUpdate = {
        medicines,
        doctorComment,
        procedures,
      };

      const transactionDetails = {
        patient_id: treatmentData.patient_id,
        items: medicines,
        procedures,
      };

      // Update appointment and create transaction
      await Promise.all([
        updateAppointment(appointmentId, appointmentUpdate),
        createPendingTransaction(transactionDetails)
      ]);

      showGlobalToast?.({
        severity: 'success',
        summary: 'Success',
        detail: 'Treatment successfully added.',
      });

      onSuccess?.();
    } catch (error) {
      console.error('Treatment completion failed:', error);
      showGlobalToast?.({
        severity: 'error',
        summary: 'Error',
        detail: 'Failed to add treatment. Try again.',
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [updateAppointment, createPendingTransaction, showGlobalToast, onSuccess]);

  return {
    loading,
    patientAppointments,
    loadPatientAppointments,
    completeTreatment,
    setPatientAppointments
  };
};