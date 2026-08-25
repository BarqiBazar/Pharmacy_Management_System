import { apiClient } from '../../../utils/api/apiClient';

/**
 * Category API service
 */
export const categoryApi = {
  create: async (categoryName) => {
    const response = await apiClient.post('categories', { categoryName });
    return response.data;
  },
  
  update: async (categoryId, categoryName) => {
    const response = await apiClient.put(`category/${categoryId}`, { categoryName });
    return response.data;
  },
  
  getAll: async (page = 0, rows = 10, sortField, sortOrder,filter) => {
    const response = await apiClient.get(
      `categories?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
    );
    return response.data;
  },
  
  delete: async (categoryId) => {
    const response = await apiClient.delete(`category/${categoryId}`);
    return response.data;
  }
};