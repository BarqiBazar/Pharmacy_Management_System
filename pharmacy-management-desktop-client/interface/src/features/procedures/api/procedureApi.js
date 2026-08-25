import { apiClient } from '../../../utils/api/apiClient';

/**
 * Procedure API service
 */
export const procedureApi = {
    create: async (formData) => {
        const { name, types, fees } = formData; 
        const response = await apiClient.post('procedures', { name, types, fees });
        return response.data;
    },

    update: async (procedureId, updatedData) => {
        const { name, types, fees } = updatedData; 
        const response = await apiClient.put(`procedure/${procedureId}`, { name, types, fees });
        return response.data;
    },

    getAll: async (page = 0, rows = 10, sortField, sortOrder, filter) => {
        const response = await apiClient.get(
            `procedures?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
        );
        return response.data;
    },

    getById: async (id) => {
        const response = await apiClient.get(`procedure/${id}`); 
        return response.data;
    },

    delete: async (procedureId) => {
        const response = await apiClient.delete(`procedure/${procedureId}`); 
        return response.data;
    }
};
