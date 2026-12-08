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

/**
 * Cloud Sync (CouchDB) API service
 */
export const cloudSyncApi = {
  getStatus: () => apiClient.get('cloud-sync'),
  test: (details) => apiClient.post('cloud-sync/test', details),
  save: (details) => apiClient.put('cloud-sync', details),
  lock: (lockPassword) => apiClient.post('cloud-sync/lock', { lockPassword }),
  unlock: (lockPassword) => apiClient.post('cloud-sync/unlock', { lockPassword }),
};
