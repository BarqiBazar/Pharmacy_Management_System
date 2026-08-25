import { useState, useCallback } from 'react';
import { settingsApi } from "../api/settingApi";

/**
 * Hook for managing setting operations. All returned functions are memoized.
 */
export const useSetting = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createSetting = useCallback(async (settings) => {
        try { setIsLoading(true); return await settingsApi.create(settings); }
        finally { setIsLoading(false); }
    }, []);

    const getAllSettings = useCallback(async () => {
        try { setIsLoading(true); return await settingsApi.getAll(); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    return {
        createSetting,
        getAllSettings,
        isLoading,
    };
};
