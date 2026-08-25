import { useState, useCallback } from 'react';
import { procedureApi } from '../api/procedureApi';

/**
 * Hook for managing procedure operations. All returned functions are memoized.
 */
export const useProcedure = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createProcedure = useCallback(async (formData) => {
        try { setIsLoading(true); return await procedureApi.create(formData); }
        finally { setIsLoading(false); }
    }, []);

    const updateProcedure = useCallback(async (procedureId, updatedData) => {
        try { setIsLoading(true); return await procedureApi.update(procedureId, updatedData); }
        finally { setIsLoading(false); }
    }, []);

    const deleteProcedure = useCallback(async (procedureId) => {
        try { setIsLoading(true); return await procedureApi.delete(procedureId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllProcedures = useCallback(async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await procedureApi.getAll(page, rows, sortField, sortOrder, filter); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    const getProcedureById = useCallback(async (id) => {
        try { setIsLoading(true); return await procedureApi.getById(id); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    return {
        isLoading,
        createProcedure,
        updateProcedure,
        deleteProcedure,
        getAllProcedures,
        getProcedureById,
    };
};
