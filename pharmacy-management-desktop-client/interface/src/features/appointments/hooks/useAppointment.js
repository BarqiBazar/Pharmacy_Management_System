// src/hooks/useAppointment.js
import { useState, useMemo, useCallback } from 'react';
import { createAppointmentService } from '../services/appointmentService';
import { appointmentApi } from '../api/appointmentApi';

/**
 * Hook for managing appointment operations — backed by AppointmentService.
 * All returned functions are memoized so consumers can safely use them in
 * dependency arrays without triggering render storms.
 *
 * @param {Function} showToast - optional; a function (e.g. PrimeReact Toast.show) that the service will call for notifications.
 */
export const useAppointment = (showToast = null) => {
  const [isLoading, setIsLoading] = useState(false);

  // Memoize service so it isn't recreated on every render
  const service = useMemo(() => createAppointmentService(showToast), [showToast]);

  const createAppointment = useCallback(async (formData) => {
    try { setIsLoading(true); return await service.createAppointment(formData); }
    finally { setIsLoading(false); }
  }, [service]);

  const updateAppointment = useCallback(async (id, formData) => {
    try { setIsLoading(true); return await service.updateAppointment(id, formData); }
    finally { setIsLoading(false); }
  }, [service]);

  const patchAppointmentDetails = useCallback(async (id, formData) => {
    try { setIsLoading(true); return await appointmentApi.patch(id, formData); }
    finally { setIsLoading(false); }
  }, []);

  const deleteAppointment = useCallback(async (id) => {
    try { setIsLoading(true); return await service.deleteAppointment(id); }
    finally { setIsLoading(false); }
  }, [service]);

  const getAllAppointments = useCallback(async (
    page = 0,
    rows = 10,
    sortField = null,
    sortOrder = null,
    filter = "",
    sortStatus = "bookedFirst",
    doctorId = undefined
  ) => {
    try {
      setIsLoading(true);
      return await service.getAllAppointments({ page, rows, sortField, sortOrder, filter, sortStatus, doctorId });
    } finally { setIsLoading(false); }
  }, [service]);

  const getAppointmentsByDate = useCallback(async (date) => {
    try { setIsLoading(true); return await service.getAppointmentsByDate(date); }
    finally { setIsLoading(false); }
  }, [service]);

  const getAppointmentById = useCallback(async (id) => {
    try { setIsLoading(true); return await service.getAppointmentById(id); }
    finally { setIsLoading(false); }
  }, [service]);

  const getAppointmentsByPatientId = useCallback(async (patientId) => {
    try { setIsLoading(true); return await service.getAppointmentsByPatientId(patientId); }
    finally { setIsLoading(false); }
  }, [service]);

  return {
    isLoading,
    createAppointment,
    updateAppointment,
    patchAppointmentDetails,
    deleteAppointment,
    getAllAppointments,
    getAppointmentsByDate,
    getAppointmentById,
    getAppointmentsByPatientId,
  };
};
