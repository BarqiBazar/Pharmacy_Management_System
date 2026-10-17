import axios from 'axios';
import { emitSessionExpired } from '../sessionExpired';
import { getAuthData } from '../auth/authStore';
import getServerLink from "../../conf/AuthServer";

/**
 * Synchronous, ready-to-use API client.
 * IMPORTANT: created synchronously so it is never `undefined` when a component
 * fires its first request on mount (the old async-IIFE version had a race that
 * surfaced as "Something went wrong..." with no data).
 */
const api = axios.create({ baseURL: 'http://localhost:8200/' });

// Resolve the configured base URL once (cheap async), then attach the auth token per request.
let baseUrlResolved = false;
api.interceptors.request.use(async (config) => {
    try {
        if (!baseUrlResolved) {
            const { backendDesktopUrl } = await getServerLink();
            if (backendDesktopUrl) api.defaults.baseURL = backendDesktopUrl;
            baseUrlResolved = true;
        }
        const userData = await getAuthData();
        if (userData?.token) {
            config.headers.Authorization = `Bearer ${userData.token}`;
        }
    } catch (e) {
        // Never block a request because the token/url lookup hiccuped.
        console.warn('apiClient request setup warning:', e?.message || e);
    }
    return config;
});

// Turn raw axios failures into human-readable messages. We also inject the
// message into error.response.data.message so existing `error?.response?.data?.message`
// catches show something useful instead of a generic "Something went wrong".
api.interceptors.response.use(
    (res) => res,
    (error) => {
        if (error?.response?.status === 401 && !!error?.config?.headers?.Authorization && !/login|register|validate/i.test(error?.config?.url || '')) {
            emitSessionExpired();
        }
        let friendly;
        if (error?.code === 'ERR_NETWORK' || !error?.response) {
            friendly = 'Cannot reach the server on localhost:8200. Make sure the Pharmacy POS app is running.';
        } else {
            const status = error.response.status;
            const serverMsg = error.response?.data?.message;
            if (status === 401) friendly = 'Your session has expired. Please sign in again.';
            else if (status === 403) friendly = "You don't have permission for this action.";
            else if (status === 404) friendly = serverMsg || 'Not found.';
            else if (status >= 500) friendly = serverMsg || 'Server error. Please try again.';
            else friendly = serverMsg || 'Request failed.';
        }
        error.friendlyMessage = friendly;
        // Surface the friendly text through the shape components already read.
        if (!error.response) {
            error.response = { data: { message: friendly } };
        } else if (!error.response.data || !error.response.data.message) {
            error.response.data = { ...(error.response.data || {}), message: friendly };
        }
        return Promise.reject(error);
    }
);

// Backward compatible: some modules may import createApiClient.
export const createApiClient = async () => api;

export const apiClient = api;
