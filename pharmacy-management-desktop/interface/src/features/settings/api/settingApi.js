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
      backupFrequency,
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
      backupFrequency,
    });
    return response.data;
  },

  getAll: async () => {
    const response = await apiClient.get('settings');
    return response.data;
  },
};

/**
 * Backup API service (local backups)
 */
export const backupApi = {
  getStatus: async () => {
    const response = await apiClient.get('backup/status');
    return response.data;
  },
  runNow: async () => {
    const response = await apiClient.post('backup/run');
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
