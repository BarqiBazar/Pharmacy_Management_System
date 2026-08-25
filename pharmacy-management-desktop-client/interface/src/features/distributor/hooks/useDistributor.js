import { useState, useCallback } from 'react';
import { distributorApi } from '../api/distributorApi';

/**
 * Hook for managing distributor operations. All returned functions are memoized.
 */
export const useDistributor = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createDistributor = useCallback(async (formData) => {
        try { setIsLoading(true); return await distributorApi.create(formData); }
        finally { setIsLoading(false); }
    }, []);

    const updateDistributor = useCallback(async (staffId, formData) => {
        try { setIsLoading(true); return await distributorApi.update(staffId, formData); }
        finally { setIsLoading(false); }
    }, []);

    const deleteDistributor = useCallback(async (staffId) => {
        try { setIsLoading(true); return await distributorApi.delete(staffId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllDistributors = useCallback(async (page = 0, rows = 10, sortField = "title", sortOrder = 1, filter = "", filterType) => {
        try { setIsLoading(true); return await distributorApi.getAll(page, rows, sortField, sortOrder, filter, filterType); }
        finally { setIsLoading(false); }
    }, []);

    const payDistributor = useCallback(async ({ distributorId, invoiceId, amount }) => {
        try { setIsLoading(true); return await distributorApi.pay({ distributorId, invoiceId, amount }); }
        finally { setIsLoading(false); }
    }, []);

    return {
        isLoading,
        createDistributor,
        deleteDistributor,
        getAllDistributors,
        updateDistributor,
        payDistributor,
    };
};
