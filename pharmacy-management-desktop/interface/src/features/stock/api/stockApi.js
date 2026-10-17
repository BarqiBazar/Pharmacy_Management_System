import { apiClient } from '../../../utils/api/apiClient';

/**
 * Stock API service
 */
export const stockApi = {
    create: async (formData) => {
        const {
            product_id,
            distributor_id,
            stock,
            bonusStock,
            retailPrice,
            tradePrice,
            stockWarning,
            decreaseSalePercent,
            withHoldingTax,
            batchNumber,
            expiryDate,
            purchasePrice,
            barcode,
            qrCode,
            reason,
        } = formData;
        const response = await apiClient.post('stock', {
            product_id,
            distributor_id,
            stock,
            bonusStock,
            retailPrice,
            tradePrice,
            stockWarning,
            decreaseSalePercent,
            withHoldingTax,
            batchNumber,
            barcode,
            qrCode,
            expiryDate,
            purchasePrice,
            reason,
        });
        return response.data;
    },

    update: async (stockId, formData) => {
        const {
            product_id,
            distributor_id,
            stock,
            bonusStock,
            totalStock,
            retailPrice,
            tradePrice,
            stockWarning,
            decreaseSalePercent,
            withHoldingTax,
            batchNumber,
            barcode,
            qrCode,
            expiryDate,
            purchasePrice,
            reason,
        } = formData;

        const response = await apiClient.put(`stock/${stockId}`, {
            product_id,
            distributor_id,
            stock,
            bonusStock,
            totalStock,
            retailPrice,
            tradePrice,
            stockWarning,
            decreaseSalePercent,
            withHoldingTax,
            batchNumber,
            barcode,
            qrCode,
            expiryDate,
            purchasePrice,
            reason,
        });
        return response.data;
    },

    delete: async (stockId, reason = '') => {
        const response = await apiClient.delete(`stock/${stockId}`, {
            data: { reason } // Send reason in request body for DELETE
        });
        return response.data;
    },

    getAll: async (page = 0, rows = 10, sortField, sortOrder, filter, category, barcode, pos = false) => {
        const response = await apiClient.get(
            `stock?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}&category=${category}&barcode=${barcode}${pos ? '&pos=1' : ''}`
        );
        return response.data;
    },

    getByDistributorId: async (id, page = 0, rows = 10, sortField, sortOrder, filter) => {
        const response = await apiClient.get(
            `stock/distributor/${id}?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
        );
        return response.data;
    },

    getByExpiryDate: async (days, page = 0, rows = 10, sortField, sortOrder, filter) => {
        const response = await apiClient.get(
            `stock/expiry/${days}?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
        );
        return response.data;
    },

    // Phase 3: expired + near-expiry dashboard (bucketed: expired / <=30d / <=90d)
    getExpiryReport: async (filter = '') => {
        const response = await apiClient.get(`stock/expiry-report?filter=${encodeURIComponent(filter)}`);
        return response.data;
    },

    // Phase 7: stock valuation (Σ qty×cost, retail value, per-category breakdown)
    getValuation: async () => {
        const response = await apiClient.get('stock/valuation');
        return response.data;
    },

    getLowStockByDistributorId: async (id, page = 0, rows = 10, sortField, sortOrder, filter) => {
        const response = await apiClient.get(
            `stock/low-stock/distributor/${id}?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
        );
        return response.data;
    },

    getLowStock: async (page = 0, rows = 10, sortField = "totalStock", sortOrder = 1) => {
        const params = new URLSearchParams({
            page: page.toString(),
            rows: rows.toString(),
            sortField: sortField,
            sortOrder: sortOrder.toString(),
        });
        const response = await apiClient.get(`stock/low-stock?${params.toString()}`);
        return response.data;
    },

    getOutOfStock: async (page = 0, rows = 10, sortField = "product_name", sortOrder = 1) => {
        const params = new URLSearchParams({
            page: page.toString(),
            rows: rows.toString(),
            sortField: sortField,
            sortOrder: sortOrder.toString(),
        });
        const response = await apiClient.get(`stock/out-of-stock?${params.toString()}`);
        return response.data;
    },

    bulkStock: async (adjustments, reason = '') => {
        const response = await apiClient.post('stock/bulk-stock', {
            adjustments,
            reason
        });
        return response.data;
    },

    bulkCreate: async (distributorId, stockItems, invoiceId, totalInvoiceAmount, paidAmount, reason, onProgress) => {
        const response = await apiClient.post('stock/bulk-create', {
            distributorId,
            stockItems,
            invoiceId,
            totalInvoiceAmount,
            paidAmount,
            reason
        }, {
            onUploadProgress: (progressEvent) => {
                const percentage = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                onProgress?.({
                    percentage,
                    message: `Creating stock items... ${percentage}%`
                });
            }
        });
        return response.data;
    },

    getHistory: async (page = 0, rows = 10, sortField = 'createdAt', sortOrder = -1, filter = '', action = '', stockId = '', startDate = '', endDate = '', userId = '') => {
        const params = new URLSearchParams({
            page: page.toString(),
            rows: rows.toString(),
            sortField,
            sortOrder: sortOrder.toString(),
            filter,
            action,
            stockId,
            startDate,
            endDate,
            userId
        });

        const response = await apiClient.get(`stock-history?${params}`);
        return response.data;
    },

    getHistoryByStockId: async (stockId, page = 0, rows = 10) => {
        const response = await apiClient.get(
            `stock-history/stock/${stockId}?page=${page}&rows=${rows}`
        );
        return response.data;
    },

    getHistoryStats: async () => {
        const response = await apiClient.get('stock-history/stats');
        return response.data;
    },

    getStockForBulkUpdate: async (distributorId) => {
        const response = await apiClient.get(`stock/bulk-update/distributor/${distributorId}`);
        return response.data;
    },

    processBulkStockUpdate: async (distributorId, updates, reason = '') => {
        const response = await apiClient.post('stock/bulk-update/process', {
            distributorId,
            updates,
            reason
        });
        return response.data;
    },

    searchMedicine: async (searchTerm = '', page = 0, limit = 10, excludeProductIds = []) => {
        const params = new URLSearchParams({
            q: searchTerm,
            page,
            limit,
        });
        if (excludeProductIds.length > 0) {
            params.set('exclude', excludeProductIds.join(','));
        }
        const response = await apiClient.get(`stock/search-medicines?${params.toString()}`);
        return response.data;
    }
};