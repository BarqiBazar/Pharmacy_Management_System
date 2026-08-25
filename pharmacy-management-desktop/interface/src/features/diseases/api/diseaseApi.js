import { apiClient } from '../../../utils/api/apiClient';

/**
 * Disease API service
 * - create/update accept { diseaseName, products: [{ product, quantity, unit }] }
 * - index uses standard paging/sorting/filtering
 * Expected backend routes:
 *   POST   /diseases
 *   GET    /diseases
 *   GET    /disease/:id
 *   PUT    /disease/:id
 *   DELETE /disease/:id
 */
export const diseaseApi = {
  create: async (payload) => {
    const response = await apiClient.post('diseases', payload);
    return response.data;
  },

  update: async (diseaseId, payload) => {
    const response = await apiClient.put(`disease/${encodeURIComponent(diseaseId)}`, payload);
    return response.data;
  },

  getAll: async (
    page = 0,
    rows = 10,
    sortField = 'name',
    sortOrder = 1,
    filter = ''
  ) => {
    const response = await apiClient.get(
      `diseases?page=${page}&rows=${rows}` +
      `&sortField=${encodeURIComponent(sortField)}` +
      `&sortOrder=${sortOrder}` +
      `&filter=${encodeURIComponent(filter)}`
    );
    return response.data;
  },

  getById: async (diseaseId) => {
    const response = await apiClient.get(`disease/${encodeURIComponent(diseaseId)}`);
    return response.data;
  },

  delete: async (diseaseId) => {
    const response = await apiClient.delete(`disease/${encodeURIComponent(diseaseId)}`);
    return response.data;
  },
};
