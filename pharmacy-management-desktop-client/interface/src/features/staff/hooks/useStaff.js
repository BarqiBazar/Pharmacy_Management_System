import { useState, useCallback } from 'react';
import { staffApi } from '../api/staffApi';

/**
 * Hook for managing staff operations. All returned functions are memoized.
 */
export const useStaff = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createStaff = useCallback(async (formData) => {
        try { setIsLoading(true); return await staffApi.create(formData); }
        finally { setIsLoading(false); }
    }, []);

    const updateStaff = useCallback(async (staffId, formData) => {
        try { setIsLoading(true); return await staffApi.update(staffId, formData); }
        finally { setIsLoading(false); }
    }, []);

    const deleteStaff = useCallback(async (staffId) => {
        try { setIsLoading(true); return await staffApi.delete(staffId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllStaff = useCallback(async () => {
        try { setIsLoading(true); return await staffApi.getAll(); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    const getAllRegisteredUsers = useCallback(async () => {
        try { setIsLoading(true); return await staffApi.getAllRegisteredUsers(); }
        finally { setIsLoading(false); }
    }, []);

    const login = useCallback(async (credentials) => {
        try { setIsLoading(true); return await staffApi.login(credentials); }
        finally { setIsLoading(false); }
    }, []);

    return {
        createStaff,
        deleteStaff,
        getAllStaff,
        getAllRegisteredUsers,
        updateStaff,
        isLoading,
        login,
    };
};
