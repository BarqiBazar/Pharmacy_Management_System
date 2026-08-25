import { apiClient } from '../../../utils/api/apiClient';

/**
 * Distributor API service
 */
export const distributorApi = {
    create: async (formData) => {
        const { title, address, phone, booker, accountNumber, ntn } = formData;
        const response = await apiClient.post('distributors', { title, address, phone, booker, accountNumber, ntn });
        return response.data;
    },

    update: async (distributorId, formData) => {
        const { title, address, phone, booker, accountNumber, ntn } = formData;
        const response = await apiClient.put(`distributor/${distributorId}`, { title, address, phone, booker, accountNumber, ntn });
        return response.data;
    },

    getAll: async (page = 0, rows = 10, sortField, sortOrder, filter, filterType) => {
        const response = await apiClient.get(
            `distributors?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}&type=${filterType}`
        );
        return response.data;
    },

    delete: async (distributorId) => {
        const response = await apiClient.delete(`distributor/${distributorId}`);
        return response.data;
    },

    pay: async ({ distributorId, invoiceId, amount }) => {
        const response = await apiClient.post('distributors/pay', {
            distributorId,
            invoiceId,
            amount
        });
        return response.data;
    },
};