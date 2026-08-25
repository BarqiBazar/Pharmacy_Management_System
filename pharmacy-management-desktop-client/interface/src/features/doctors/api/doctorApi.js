import { apiClient } from '../../../utils/api/apiClient';

/**
 * Doctor API service
 */
export const doctorApi = {
  create: async (doctorName, specialization, username, password, role) => {
    const response = await apiClient.post('doctors', { doctorName, specialization, username, password, role });
    return response.data;
  },
  update: async (doctorId, doctorName, specialization, username, password, role) => {
    const response = await apiClient.put(`doctor/${doctorId}`, { doctorName, specialization, username, password, role });
    return response.data;
  },

  getAll: async (page = 0, rows = 10, sortField, sortOrder, filter) => {
    const response = await apiClient.get(
      `doctors?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
    );
    return response.data;
  },

  delete: async (doctorId) => {
    const response = await apiClient.delete(`doctor/${doctorId}`);
    return response.data;
  }
}