import { useState, useCallback } from 'react';
import { diseaseApi } from '../api/diseaseApi';

/**
 * Hook for managing disease operations. All returned functions are memoized.
 * Works with payload: { diseaseName, products: [{ product, quantity, unit }] }
 */
export const useDisease = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createDisease = useCallback(async (payload) => {
        try { setIsLoading(true); return await diseaseApi.create(payload); }
        finally { setIsLoading(false); }
    }, []);

    const updateDisease = useCallback(async (diseaseId, payload) => {
        try { setIsLoading(true); return await diseaseApi.update(diseaseId, payload); }
        finally { setIsLoading(false); }
    }, []);

    const deleteDisease = useCallback(async (diseaseId) => {
        try { setIsLoading(true); return await diseaseApi.delete(diseaseId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllDiseases = useCallback(async (page = 0, rows = 10, sortField = 'name', sortOrder = 1, filter = '') => {
        try { setIsLoading(true); return await diseaseApi.getAll(page, rows, sortField, sortOrder, filter); }
        catch (error) { console.log(error); return { diseases: [], totalDiseases: 0 }; }
        finally { setIsLoading(false); }
    }, []);

    const getDiseaseById = useCallback(async (diseaseId) => {
        try { setIsLoading(true); return await diseaseApi.getById(diseaseId); }
        finally { setIsLoading(false); }
    }, []);

    return {
        createDisease,
        updateDisease,
        deleteDisease,
        getAllDiseases,
        getDiseaseById,
        isLoading,
    };
};
