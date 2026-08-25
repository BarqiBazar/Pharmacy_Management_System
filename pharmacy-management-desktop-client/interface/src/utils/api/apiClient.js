import axios from 'axios';
import { getAuthData } from '../auth/authStore';
import getServerLink from "../../conf/AuthServer";

/**
 * Creates an authenticated API client for the electron app
 */
export const createApiClient = async () => {
    try {
        const { backendDesktopUrl } = await getServerLink();

        const api = axios.create({
            baseURL: backendDesktopUrl
        });

        // Add auth token to requests
        api.interceptors.request.use(async (config) => {
            try {
                const userData = await getAuthData();
                if (userData?.token) {
                    config.headers.Authorization = `Bearer ${userData.token}`;
                }
                return config;
            } catch (error) {
                return Promise.reject(error);
            }
        });

        return api;
    } catch (error) {
        console.error("Error creating API client", error);
        throw error;
    }
};

let apiClient;
(async () => {
    apiClient = await createApiClient();
})();

export { apiClient };

/**
 * Live-update the baseURL of the running apiClient.
 * Call this right after window.electronAPI.saveServerUrl(newUrl) so the
 * already-mounted axios instance starts targeting the new server immediately
 * (otherwise it keeps the URL it captured at app boot).
 *
 * Safe to call before the apiClient IIFE has resolved — it retries until ready.
 */
export const setApiBaseUrl = (url) => {
    if (typeof url !== 'string' || !url.length) return;
    const apply = () => {
        if (apiClient) {
            apiClient.defaults.baseURL = url;
        } else {
            setTimeout(apply, 10);
        }
    };
    apply();
};
