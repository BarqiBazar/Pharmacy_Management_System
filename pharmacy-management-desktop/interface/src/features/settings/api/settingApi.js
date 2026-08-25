import { apiClient } from '../../../utils/api/apiClient';

/**
 * Settings API service
 */
export const settingsApi = {
  create: async (settings) => {
    const {
      clinicName,
      clinicLocation,
      clinicContactNumber,
      clinicSecondContactNumber,
      licenseNumber,
      expiryPolicy,
      logo,
      appointmentGap,
      appointmentStartTime,
      appointmentEndTime,
    } = settings;
    const response = await apiClient.post('settings', {
      clinicName,
      clinicLocation,
      clinicContactNumber,
      clinicSecondContactNumber,
      licenseNumber,
      expiryPolicy,
      logo,
      appointmentGap,
      appointmentStartTime,
      appointmentEndTime,
    });
    return response.data;
  },

  getAll: async () => {
    const response = await apiClient.get('settings');
    return response.data;
  },
};