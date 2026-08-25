import { useState, useCallback } from 'react';
import { expensecategoryApi } from '../api/ExpensecategoryApi';

/**
 * Hook for managing expense-category operations. All returned functions are memoized.
 */
export const useExpenseCategory = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createCategory = useCallback(async (categoryName) => {
        try { setIsLoading(true); return await expensecategoryApi.create(categoryName); }
        finally { setIsLoading(false); }
    }, []);

    const updateCategory = useCallback(async (categoryId, categoryName) => {
        try { setIsLoading(true); return await expensecategoryApi.update(categoryId, categoryName); }
        finally { setIsLoading(false); }
    }, []);

    const deleteCategory = useCallback(async (categoryId) => {
        try { setIsLoading(true); return await expensecategoryApi.delete(categoryId); }
        finally { setIsLoading(false); }
    }, []);

    const getAllCategories = useCallback(async (page = 0, rows = 10, sortField = "name", sortOrder = 1, filter = "", startDate = null, endDate = null) => {
        try { setIsLoading(true); return await expensecategoryApi.getAll(page, rows, sortField, sortOrder, filter, startDate, endDate); }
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
