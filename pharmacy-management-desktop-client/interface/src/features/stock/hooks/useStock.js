import { useState, useCallback } from 'react';
import { stockApi } from '../api/stockApi';

/**
 * Hook for managing stock operations. All returned functions are memoized so
 * consumers can safely depend on them without triggering render storms.
 */
export const useStock = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [progressStatus, setProgressStatus] = useState('');

    const createStock = useCallback(async (formData) => {
        try { setIsLoading(true); return await stockApi.create(formData); }
        finally { setIsLoading(false); }
    }, []);

    const updateStock = useCallback(async (stockId, formData) => {
        try { setIsLoading(true); return await stockApi.update(stockId, formData); }
        finally { setIsLoading(false); }
    }, []);

    const deleteStock = useCallback(async (stockId, reason = '') => {
        try { setIsLoading(true); return await stockApi.delete(stockId, reason); }
        finally { setIsLoading(false); }
    }, []);

    const getAllStock = useCallback(async (page = 0, rows = 10, sortField = "product.name", sortOrder = 1, filter = "", category = "*", barcode = "", pos = false) => {
        try { setIsLoading(true); return await stockApi.getAll(page, rows, sortField, sortOrder, filter, category, barcode, pos); }
        finally { setIsLoading(false); }
    }, []);

    const getByDistributorId = useCallback(async (id, page = 0, rows = 10, sortField = "product?.name", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await stockApi.getByDistributorId(id, page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getByExpiryDate = useCallback(async (days, page = 0, rows = 10, sortField = "expiryDate", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await stockApi.getByExpiryDate(days, page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getLowStockByDistributorId = useCallback(async (id, page = 0, rows = 10, sortField = "product?.name", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await stockApi.getLowStockByDistributorId(id, page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getLowStock = useCallback(async (page = 0, rows = 10, sortField = "totalStock", sortOrder = 1) => {
        try { setIsLoading(true); return await stockApi.getLowStock(page, rows, sortField, sortOrder); }
        finally { setIsLoading(false); }
    }, []);

    const getOutOfStockProducts = useCallback(async (page = 0, rows = 10, sortField = "product_name", sortOrder = 1) => {
        try { setIsLoading(true); return await stockApi.getOutOfStock(page, rows, sortField, sortOrder); }
        finally { setIsLoading(false); }
    }, []);

    const bulkStock = useCallback(async (adjustments, reason = '') => {
        try { setIsLoading(true); return await stockApi.bulkStock(adjustments, reason); }
        finally { setIsLoading(false); }
    }, []);

    const searchMedicine = useCallback(async (arg1 = '', arg2 = 0, arg3 = 10, arg4 = []) => {
        let searchTerm = '';
        let page = 0;
        let limit = 10;
        let excludeProductIds = [];

        if (typeof arg1 === 'object' && arg1 !== null && !Array.isArray(arg1)) {
            const opts = arg1;
            searchTerm = opts.searchTerm ?? '';
            page = opts.page ?? 0;
            limit = opts.limit ?? 10;
            excludeProductIds = opts.excludeProductIds ?? [];
        } else {
            searchTerm = arg1 ?? '';
            page = arg2 ?? 0;
            limit = arg3 ?? 10;
            excludeProductIds = arg4 ?? [];
        }

        if (!Array.isArray(excludeProductIds)) {
            if (typeof excludeProductIds === 'string') {
                excludeProductIds = excludeProductIds.split(',').map((s) => s.trim()).filter(Boolean);
            } else {
                excludeProductIds = [excludeProductIds];
            }
        }

        try {
            setIsLoading(true);
            return await stockApi.searchMedicine(searchTerm, page, limit, excludeProductIds);
        } finally { setIsLoading(false); }
    }, []);

    const getStockForBulkUpdate = useCallback(async (distributorId) => {
        try { setIsLoading(true); return await stockApi.getStockForBulkUpdate(distributorId); }
        finally { setIsLoading(false); }
    }, []);

    const processBulkStockUpdate = useCallback(async (distributorId, updates, reason = '', onProgressUpdate = null) => {
        try {
            setIsProcessing(true);
            setProgress(0);
            setProgressStatus('Initializing bulk update...');

            if (onProgressUpdate) {
                setProgressStatus('Processing updates...');
                onProgressUpdate({ stage: 'processing', progress: 10, message: 'Starting bulk update process' });
            }

            const response = await stockApi.processBulkStockUpdate(distributorId, updates, reason);

            if (onProgressUpdate) {
                setProgress(100);
                setProgressStatus('Update completed');
                onProgressUpdate({
                    stage: 'completed',
                    progress: 100,
                    message: `Update completed: ${response.results.successful} successful, ${response.results.failed} failed`,
                    results: response.results,
                });
            }
            return response;
        } finally {
            setIsProcessing(false);
            setProgress(0);
            setProgressStatus('');
        }
    }, []);

    const processBulkStockCreation = useCallback(async (
        distributorId, stockItems, invoiceId, totalInvoiceAmount, paidAmount, reason, onProgress
    ) => {
        try {
            setIsProcessing(true);
            setProgress(0);

            const response = await stockApi.bulkCreate(
                distributorId, stockItems, invoiceId, totalInvoiceAmount, paidAmount, reason,
                (progressData) => {
                    setProgress(progressData.percentage);
                    setProgressStatus(progressData.message);
                    onProgress?.(progressData);
                }
            );

            setProgress(100);
            return response;
        } finally {
            setIsProcessing(false);
        }
    }, []);

  return {
    isLoading,
    isProcessing,
    progress,
    progressStatus,
    createStock,
    updateStock,
    deleteStock,
    getAllStock,
    searchMedicine,
    getByDistributorId,
    getLowStockByDistributorId,
    getByExpiryDate,
    getLowStock,
    getOutOfStockProducts,
    bulkStock,
    getStockForBulkUpdate,
    processBulkStockUpdate,
    processBulkStockCreation,
};
};

/**
 * Hook for managing stock history operations
 */
export const useStockHistory = () => {
    const [isLoading, setIsLoading] = useState(false);

    const getHistory = useCallback(async (page = 0, rows = 10, sortField = 'createdAt', sortOrder = -1, filter = '', action = '', stockId = '', startDate = '', endDate = '', userId = '') => {
        try { setIsLoading(true); return await stockApi.getHistory(page, rows, sortField, sortOrder, filter, action, stockId, startDate, endDate, userId); }
        finally { setIsLoading(false); }
    }, []);

    const getHistoryByStockId = useCallback(async (stockId, page = 0, rows = 10) => {
        try { setIsLoading(true); return await stockApi.getHistoryByStockId(stockId, page, rows); }
        finally { setIsLoading(false); }
    }, []);

    const getHistoryStats = useCallback(async () => {
        try { setIsLoading(true); return await stockApi.getHistoryStats(); }
        finally { setIsLoading(false); }
    }, []);

    return {
        getHistory,
        getHistoryByStockId,
        getHistoryStats,
        isLoading,
    };
};
