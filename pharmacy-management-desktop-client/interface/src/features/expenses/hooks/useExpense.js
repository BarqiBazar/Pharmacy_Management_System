import { useState, useCallback } from 'react';
import { expenseApi } from '../api/expenseApi';

/**
 * Hook for managing expense operations. All returned functions are memoized.
 */
export const useExpense = () => {
    const [isLoading, setIsLoading] = useState(false);

    const createExpense = useCallback(async (description, amount, selectedCategory) => {
        try { setIsLoading(true); return await expenseApi.create(description, amount, selectedCategory); }
        finally { setIsLoading(false); }
    }, []);

    const getAllExpenses = useCallback(async (filter) => {
        try { setIsLoading(true); return await expenseApi.getAll(filter); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    const getAggregatedExpenses = useCallback(async (period) => {
        try { setIsLoading(true); return await expenseApi.getAggregatedExpenses(period); }
        catch (error) { console.log(error); }
        finally { setIsLoading(false); }
    }, []);

    return {
        createExpense,
        getAllExpenses,
        isLoading,
        getAggregatedExpenses,
    };
};
