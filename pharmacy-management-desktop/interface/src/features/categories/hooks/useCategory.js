import { useState} from 'react';
import { categoryApi } from '../api/categoryApi';

/**
 * Hook for managing category operations
 */
export const useCategory = () => {
    const [isLoading, setIsLoading] = useState(false);

    /**
     * Create a new category
     */
    const createCategory = async (categoryName) => {
        try {
            setIsLoading(true);
            const response = await categoryApi.create(categoryName);
            return response;
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Update an existing category
     */
    const updateCategory = async (categoryId, categoryName) => {
        try {
            setIsLoading(true);
            const response = await categoryApi.update(categoryId, categoryName);
            return response;
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Delete a category
     */
    const deleteCategory = async (categoryId) => {
        try {
            setIsLoading(true);
            const response = await categoryApi.delete(categoryId);
            return response;
        } catch (error) {
            throw error;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Get all categories
     */
    const getAllCategories = async (page = 0, rows = 10, sortField = "name", sortOrder = 1,filter="") => {
        try {
          setIsLoading(true);
          const response = await categoryApi.getAll(page, rows,sortField,sortOrder,filter);
          return response;
        } catch (error) {
          console.log(error);
          return { categories: [], totalCategories: 0 }; // Default fallback
        } finally {
          setIsLoading(false);
        }
      };
      

    return {
        createCategory,
        updateCategory,
        deleteCategory,
        getAllCategories,
        isLoading
    };
};