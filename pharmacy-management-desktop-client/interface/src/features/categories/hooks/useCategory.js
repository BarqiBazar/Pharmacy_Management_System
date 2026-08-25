import { useState, useCallback } from 'react';
import { categoryApi } from '../api/categoryApi';

/**
 * Hook for managing category operations. All returned functions are memoized.
 */
export const useCategory = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createCategory = useCallback(async (categoryName) => {
        try { setIsLoading(true); return await categoryApi.create(categoryName); }
        finally { setIsLoading(false); }
    }, []);

    const updateCategory = useCallback(async (categoryId, categoryName) => {
        try { setIsLoading(true); return await categoryApi.update(categoryId, categoryName); }
        finally { setIsLoading(false); }
    }, []);

    const deleteCategory = useCallback(async (categoryId) => {
        try { setIsLoading(true); return await categoryApi.delete(categoryId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllCategories = useCallback(async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "") => {
        try { setIsLoading(true); return await categoryApi.getAll(page, rows, sortField, sortOrder, filter); }
        catch (error) { console.log(error); return { categories: [], totalCategories: 0 }; }
        finally { setIsLoading(false); }
    }, []);

    return {
        createCategory,
        updateCategory,
        deleteCategory,
        getAllCategories,
        isLoading,
    };
};
