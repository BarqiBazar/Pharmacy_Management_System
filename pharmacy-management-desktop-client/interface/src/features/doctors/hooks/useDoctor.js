import { useState, useCallback } from 'react';
import { doctorApi } from '../api/doctorApi';

/**
 * Hook for managing doctor operations. All returned functions are memoized so
 * consumers can safely use them in dependency arrays without re-render churn.
 */
export const useDoctor = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createDoctor = useCallback(async (doctorName, specialization, username, password, role) => {
        try {
            setIsLoading(true);
            return await doctorApi.create(doctorName, specialization, username, password, role);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const updateDoctor = useCallback(async (doctorId, doctorName, specialization, username, password, role) => {
        try {
            setIsLoading(true);
            return await doctorApi.update(doctorId, doctorName, specialization, username, password, role);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const deleteDoctor = useCallback(async (doctorId) => {
        try {
            setIsLoading(true);
            return await doctorApi.delete(doctorId);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const getAllDoctors = useCallback(async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            return await doctorApi.getAll(page, rows, sortField, sortOrder, filter);
        } catch (error) {
            console.log(error);
            return { doctors: [], totalDoctors: 0 };
        } finally {
            setIsLoading(false);
        }
    }, []);

    return {
        createDoctor,
        updateDoctor,
        deleteDoctor,
        getAllDoctors,
        isLoading,
    };
};
