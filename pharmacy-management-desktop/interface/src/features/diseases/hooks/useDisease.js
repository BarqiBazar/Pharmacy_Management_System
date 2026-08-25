import { useState } from 'react';
import { diseaseApi } from '../api/diseaseApi';

/**
 * Hook for managing disease operations
 * Works with payload: { diseaseName, products: [{ product, quantity, unit }] }
 */
export const useDisease = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createDisease = async (payload) => {
        try {
            setIsLoading(true);
            // payload = { diseaseName, products: [...] }
            return await diseaseApi.create(payload);
        } finally {
            setIsLoading(false);
        }
    };

    const updateDisease = async (diseaseId, payload) => {
        try {
            setIsLoading(true);
            return await diseaseApi.update(diseaseId, payload);
        } finally {
            setIsLoading(false);
        }
    };

    const deleteDisease = async (diseaseId) => {
        try {
            setIsLoading(true);
            return await diseaseApi.delete(diseaseId);
        } finally {
            setIsLoading(false);
        }
    };

    const getAllDiseases = async (
        page = 0,
        rows = 10,
        sortField = 'name',
        sortOrder = 1,
        filter = ''
    ) => {
        try {
            setIsLoading(true);
            return await diseaseApi.getAll(page, rows, sortField, sortOrder, filter);
        } catch (error) {
            console.log(error);
            return { diseases: [], totalDiseases: 0 };
        } finally {
            setIsLoading(false);
        }
    };

    const getDiseaseById = async (diseaseId) => {
        try {
            setIsLoading(true);
            return await diseaseApi.getById(diseaseId);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        createDisease,
        updateDisease,
        deleteDisease,
        getAllDiseases,
        getDiseaseById,
        isLoading,
    };
};
