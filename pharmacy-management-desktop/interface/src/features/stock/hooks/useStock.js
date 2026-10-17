import { useState } from 'react';
import { stockApi } from '../api/stockApi';

/**
 * Hook for managing stock operations
 */
export const useStock = () => {

    const [isLoading, setIsLoading] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState(0);
    const [progressStatus, setProgressStatus] = useState('');
    /**
     * Create stock
     */
    const createStock = async (formData) => {
        try {
            setIsLoading(true);
            const response = await stockApi.create(formData);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Update an existing stock
     */
    const updateStock = async (stockId, formData) => {
        try {
            setIsLoading(true);
            const response = await stockApi.update(stockId, formData);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Delete a stock
     */
    const deleteStock = async (stockId, reason = '') => {
        try {
            setIsLoading(true);
            const response = await stockApi.delete(stockId, reason);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get all stock
     */
    const getAllStock = async (page = 0, rows = 10, sortField = "product.name", sortOrder = 1, filter = "", category = "*", barcode = "", pos = false) => {
        try {
            setIsLoading(true);
            const response = await stockApi.getAll(page, rows, sortField, sortOrder, filter, category, barcode, pos);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
    * Get Distributer By ID
    */
    const getByDistributorId = async (id, page = 0, rows = 10, sortField = "product?.name", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            const response = await stockApi.getByDistributorId(id, page, rows, sortField, sortOrder, filter);
            return response;
        } finally {
            setIsLoading(false);
        }
    }

    /**
    * Get Stock By Expiry Date
    */
    const getByExpiryDate = async (days, page = 0, rows = 10, sortField = "expiryDate", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            const response = await stockApi.getByExpiryDate(days, page, rows, sortField, sortOrder, filter);
            return response;
        } finally {
            setIsLoading(false);
        }
    }

    /**
     * Get Low Stock by Distributor ID
     */
    const getLowStockByDistributorId = async (id, page = 0, rows = 10, sortField = "product?.name", sortOrder = 1, filter = "") => {
        try {
            setIsLoading(true);
            const response = await stockApi.getLowStockByDistributorId(id, page, rows, sortField, sortOrder, filter);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get Low Stock
     */
    const getLowStock = async (page = 0, rows = 10, sortField = "totalStock", sortOrder = 1) => {
        try {
            setIsLoading(true);
            const response = await stockApi.getLowStock(page, rows, sortField, sortOrder);
            return response;
        } finally {
            setIsLoading(false);
        }
    };
    /**
     * Get Out of stock products
     */
    const getOutOfStockProducts = async (page = 0, rows = 10, sortField = "product_name", sortOrder = 1) => {
        try {
            setIsLoading(true);
            const response = await stockApi.getOutOfStock(page, rows, sortField, sortOrder);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Bulk stock
     */
    const bulkStock = async (adjustments, reason = '') => {
        try {
            setIsLoading(true);
            const response = await stockApi.bulkStock(adjustments, reason);
            return response;
        } finally {
            setIsLoading(false);
        }
    };
    const searchMedicine = async (arg1 = '', arg2 = 0, arg3 = 10, arg4 = []) => {
        // Normalize parameters so both calling styles work
        let searchTerm = '';
        let page = 0;
        let limit = 10;
        let excludeProductIds = [];

        if (typeof arg1 === 'object' && arg1 !== null && !Array.isArray(arg1)) {
            // Called with an options object
            const opts = arg1;
            searchTerm = opts.searchTerm ?? '';
            page = opts.page ?? 0;
            limit = opts.limit ?? 10;
            excludeProductIds = opts.excludeProductIds ?? [];
        } else {
            // Called with positional args
            searchTerm = arg1 ?? '';
            page = arg2 ?? 0;
            limit = arg3 ?? 10;
            excludeProductIds = arg4 ?? [];
        }

        // Ensure excludeProductIds is an array
        if (!Array.isArray(excludeProductIds)) {
            // allow passing a comma string or single id; normalize to array
            if (typeof excludeProductIds === 'string') {
                excludeProductIds = excludeProductIds.split(',').map(s => s.trim()).filter(Boolean);
            } else {
                excludeProductIds = [excludeProductIds];
            }
        }

        try {
            setIsLoading(true);
            const response = await stockApi.searchMedicine(searchTerm, page, limit, excludeProductIds);
            return response; // stockApi.searchMedicines() returns response.data in your api file
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get expiry dashboard report (expired / <=30d / <=90d buckets)
     */
    const getExpiryReport = async (filter = '') => {
        try {
            setIsLoading(true);
            const response = await stockApi.getExpiryReport(filter);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get stock valuation (Phase 7)
     */
    const getValuation = async () => {
        try {
            setIsLoading(true);
            const response = await stockApi.getValuation();
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    const getStockForBulkUpdate = async (distributorId) => {
        try {
            setIsLoading(true);
            const response = await stockApi.getStockForBulkUpdate(distributorId);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    const processBulkStockUpdate = async (distributorId, updates, reason = '', onProgressUpdate = null) => {
        try {
            setIsProcessing(true);
            setProgress(0);
            setProgressStatus('Initializing bulk update...');

            // Simulate progress updates if callback provided
            if (onProgressUpdate) {
                setProgressStatus('Processing updates...');
                onProgressUpdate({
                    stage: 'processing',
                    progress: 10,
                    message: 'Starting bulk update process'
                });
            }

            const response = await stockApi.processBulkStockUpdate(distributorId, updates, reason);

            // Final progress update
            if (onProgressUpdate) {
                setProgress(100);
                setProgressStatus('Update completed');
                onProgressUpdate({
                    stage: 'completed',
                    progress: 100,
                    message: `Update completed: ${response.results.successful} successful, ${response.results.failed} failed`,
                    results: response.results
                });
            }

            return response;
        } finally {
            setIsProcessing(false);
            setProgress(0);
            setProgressStatus('');
        }
    };

    const processBulkStockCreation = async (
        distributorId,
        stockItems,
        invoiceId,
        totalInvoiceAmount,
        paidAmount,
        reason,
        onProgress
    ) => {
        try {
            setIsProcessing(true);
            setProgress(0);

            const response = await stockApi.bulkCreate(
                distributorId,
                stockItems,
                invoiceId,
                totalInvoiceAmount,
                paidAmount,
                reason,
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
    };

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
    getExpiryReport,
    getValuation,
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

    /**
     * Get stock history with filtering and pagination
     */
    const getHistory = async (page = 0, rows = 10, sortField = 'createdAt', sortOrder = -1, filter = '', action = '', stockId = '', startDate = '', endDate = '', userId = '') => {
        try {
            setIsLoading(true);
            const response = await stockApi.getHistory(page, rows, sortField, sortOrder, filter, action, stockId, startDate, endDate, userId);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get history for a specific stock item
     */
    const getHistoryByStockId = async (stockId, page = 0, rows = 10) => {
        try {
            setIsLoading(true);
            const response = await stockApi.getHistoryByStockId(stockId, page, rows);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get history statistics
     */
    const getHistoryStats = async () => {
        try {
            setIsLoading(true);
            const response = await stockApi.getHistoryStats();
            return response;
        } finally {
            setIsLoading(false);
        }
    };



    return {

        getHistory,
        getHistoryByStockId,
        getHistoryStats,
        isLoading
    };
};