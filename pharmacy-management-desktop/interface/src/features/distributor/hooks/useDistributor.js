import { useState } from 'react';
import { distributorApi } from '../api/distributorApi';

/**
 * Hook for managing distributor operations
 */
export const useDistributor = () => {
    const [isLoading, setIsLoading] = useState(false);

    /**
     * Create Staff
     */
    const createDistributor = async (formData) => {
        try {
            setIsLoading(true);
            const response = await distributorApi.create(formData);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Update an existing staff
     */
    const updateDistributor = async (staffId, formData) => {
        try {
            setIsLoading(true);
            const response = await distributorApi.update(staffId, formData);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Delete a Staff
     */
    const deleteDistributor = async (staffId) => {
        try {
            setIsLoading(true);
            const response = await distributorApi.delete(staffId);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get all Satff
     */
    const getAllDistributors = async (page = 0, rows = 10, sortField = "title", sortOrder = 1, filter = "", filterType) => {
        try {
            setIsLoading(true);
            const response = await distributorApi.getAll(page, rows, sortField, sortOrder, filter, filterType);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
    * Pay distributor ledger
    */
    const payDistributor = async ({ distributorId, invoiceId, amount }) => {
        try {
            setIsLoading(true);
            return await distributorApi.pay({ distributorId, invoiceId, amount });
        } finally {
            setIsLoading(false);
        }
    };
    return {
        isLoading,
        createDistributor,
        deleteDistributor,
        getAllDistributors,
        updateDistributor,
        payDistributor,
    };
};