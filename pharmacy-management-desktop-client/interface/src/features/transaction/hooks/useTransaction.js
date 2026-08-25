import { useState, useCallback } from 'react';
import { transactionApi } from '../api/transactionApi';

/**
 * Hook for managing transactions operations. All returned functions are memoized.
 */
export const useTransaction = () => {
    const [isLoading, setIsLoading] = useState(false);

    const getAllTransactions = useCallback(async (page = 0, rows = 10, sortField = "createdAt", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await transactionApi.getAll(page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getTransactionsByStatus = useCallback(async (status, page = 0, rows = 10, sortField = 'createdAt', sortOrder = -1, filter = '') => {
        try { setIsLoading(true); return await transactionApi.getByStatus(status, page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getPendingTransactions = useCallback(async () => {
        try { setIsLoading(true); return await transactionApi.getPendingTransactions(); }
        finally { setIsLoading(false); }
    }, []);

    const getStatistics = useCallback(async (queryParams) => {
        try { setIsLoading(true); return await transactionApi.getStatistics(queryParams); }
        finally { setIsLoading(false); }
    }, []);

    const getTransactionsReport = useCallback(async (opts = {}) => {
        try { setIsLoading(true); return await transactionApi.getReport(opts); }
        finally { setIsLoading(false); }
    }, []);

    const createTransaction = useCallback(async (transactionData) => {
        try { setIsLoading(true); return await transactionApi.createTransaction(transactionData); }
        finally { setIsLoading(false); }
    }, []);

    const createPendingTransaction = useCallback(async (transactionData) => {
        try { setIsLoading(true); return await transactionApi.createPendingTransaction(transactionData); }
        finally { setIsLoading(false); }
    }, []);

    const removePendingTransaction = useCallback(async (transactionId) => {
        try { setIsLoading(true); return await transactionApi.removePending(transactionId); }
        finally { setIsLoading(false); }
    }, []);

    const softDeleteTransaction = useCallback(async (transactionId) => {
        try { setIsLoading(true); return await transactionApi.delete(transactionId); }
        finally { setIsLoading(false); }
    }, []);

    const getSalesReport = useCallback(async (params = {}) => {
        try { setIsLoading(true); return await transactionApi.getSalesReport(params); }
        finally { setIsLoading(false); }
    }, []);

    const exportSalesReport = useCallback(async (params = {}, format = 'pdf') => {
        try {
            setIsLoading(true);
            const blob = await transactionApi.exportSalesReport(params, format);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const ts = new Date().toISOString().split('T')[0];
            const ext = format === 'excel' ? 'xlsx' : format;
            link.download = `sales-report-${ts}.${ext}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            return true;
        } finally { setIsLoading(false); }
    }, []);

    return {
        isLoading,
        createTransaction,
        createPendingTransaction,
        getAllTransactions,
        getPendingTransactions,
        getStatistics,
        getTransactionsByStatus,
        getTransactionsReport,
        removePendingTransaction,
        softDeleteTransaction,
        getSalesReport,
        exportSalesReport,
    };
};
