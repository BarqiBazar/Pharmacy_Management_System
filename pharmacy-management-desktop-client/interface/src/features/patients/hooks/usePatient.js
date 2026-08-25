import { useState, useCallback } from 'react';
import { patientApi } from '../api/patientApi';

/**
 * Hook for managing patient operations. All returned functions are memoized so
 * consumers can safely include them in useEffect / useCallback dependency arrays
 * without triggering render storms.
 */
export const usePatient = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createPatient = useCallback(async (formData) => {
        try {
            setIsLoading(true);
            return await patientApi.create(formData);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updatePatient = useCallback(async (id, formData) => {
        try {
            setIsLoading(true);
            return await patientApi.update(id, formData);
        } catch (error) {
            console.error("Error while updating patient: ", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const deletePatient = useCallback(async (patientId) => {
        try {
            setIsLoading(true);
            return await patientApi.delete(patientId);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const getAllPatients = useCallback(async (page = 0, rows = 10, sortField = "patient_id", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            return await patientApi.getAll(page, rows, sortField, sortOrder, filter);
        } catch (error) {
            console.log(error);
            // Return a safe shape so callers don't have to guard for undefined when the server is unreachable
            return { patients: [], patientsCount: 0 };
        } finally {
            setIsLoading(false);
        }
    }, []);

    return {
        isLoading,
        createPatient,
        deletePatient,
        getAllPatients,
        updatePatient,
    };
};
