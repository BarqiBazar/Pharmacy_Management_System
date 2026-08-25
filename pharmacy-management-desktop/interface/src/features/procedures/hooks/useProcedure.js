import { useState } from 'react';
import { procedureApi } from '../api/procedureApi';

/**
 * Hook for managing procedure operations
 */
export const useProcedure = () => {
    const [isLoading, setIsLoading] = useState(false);

    /**
     * Create a new procedure
     */
    const createProcedure = async (formData) => {
        try {
            setIsLoading(true);
            const response = await procedureApi.create(formData);
            return response;
        } catch (error) {
            throw error
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Update an existing procedure
     */
    const updateProcedure = async (procedureId, updatedData) => {
        try {
            setIsLoading(true);
            const response = await procedureApi.update(procedureId, updatedData);
            return response;
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Delete a procedure
     */
    const deleteProcedure = async (procedureId) => {
        try {
            setIsLoading(true);
            const response = await procedureApi.delete(procedureId);
            return response;
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get all procedures
     */
    const getAllProcedures = async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            const response = await procedureApi.getAll(page, rows, sortField, sortOrder, filter);
            return response;
        } catch (error) {
            console.log(error);
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get procedure by ID
     */
    const getProcedureById = async (id) => {
        try {
            setIsLoading(true);
            const response = await procedureApi.getById(id);
            return response;
        } catch (error) {
            console.log(error);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        isLoading,
        createProcedure,
        updateProcedure,
        deleteProcedure,
        getAllProcedures,
        getProcedureById
    };
};
