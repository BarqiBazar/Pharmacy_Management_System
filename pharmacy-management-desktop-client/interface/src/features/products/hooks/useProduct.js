import { useState, useCallback } from 'react';
import { productApi } from '../api/productApi';

/**
 * Hook for managing product operations. All returned functions are memoized.
 */
export const useProduct = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createProduct = useCallback(async (formData) => {
        try { setIsLoading(true); return await productApi.create(formData); }
        finally { setIsLoading(false); }
    }, []);

    const updateProduct = useCallback(async (productId, formData) => {
        try { setIsLoading(true); return await productApi.update(productId, formData); }
        finally { setIsLoading(false); }
    }, []);

    const deleteProduct = useCallback(async (productId) => {
        try { setIsLoading(true); return await productApi.delete(productId); }
        finally { setIsLoading(false); }
    }, []);

    const importFromCSV = useCallback(async (products) => {
        try { setIsLoading(true); return await productApi.importCSV(products); }
        finally { setIsLoading(false); }
    }, []);

    const getAllProductsForCSV = useCallback(async (rows) => {
        try { setIsLoading(true); return await productApi.getAllForCSV(rows); }
        finally { setIsLoading(false); }
    }, []);

    const getAllProducts = useCallback(async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await productApi.getAll(page, rows, sortField, sortOrder, filter); }
        finally { setIsLoading(false); }
    }, []);

    const getProductKeys = useCallback(async () => {
        try { setIsLoading(true); return await productApi.getKeys(); }
        finally { setIsLoading(false); }
    }, []);

    const getProductsByDistributerId = useCallback(async (distributerId) => {
        try { setIsLoading(true); return await productApi.getByDistributerId(distributerId); }
        finally { setIsLoading(false); }
    }, []);

    return {
        createProduct,
        deleteProduct,
        importFromCSV,
        getAllProducts,
        getAllProductsForCSV,
        updateProduct,
        getProductsByDistributerId,
        isLoading,
        getProductKeys,
    };
};
