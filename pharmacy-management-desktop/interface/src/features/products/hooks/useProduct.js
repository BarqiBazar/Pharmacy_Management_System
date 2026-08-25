import { useState } from 'react';
import { productApi } from '../api/productApi';

/**
 * Hook for managing product operations
 */
export const useProduct = () => {
    const [isLoading, setIsLoading] = useState(false);

    /**
     * Create product
     */
    const createProduct = async (formData) => {
        try {
            setIsLoading(true);
            const response = await productApi.create(formData);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Update an existing product
     */
    const updateProduct = async (productId, formData) => {
        try {
            setIsLoading(true);
            const response = await productApi.update(productId, formData);
            return response;
        }finally {
            setIsLoading(false);
        }
    };
    // 
 


    /**
     * Delete a product
     */
    const deleteProduct = async (productId) => {
        try {
            setIsLoading(true);
            const response = await productApi.delete(productId);
            return response;
        } finally {
            setIsLoading(false);
        }
    };
 
  // Fixed CSV import function
  const importFromCSV = async (products) => {
    setIsLoading(true);
    try {
      const response = await productApi.importCSV(products);
      return response;
    } catch (err) {
      throw err; // Let the component handle the error
    } finally {
      setIsLoading(false);
    }
  };

  // Fixed CSV export function
  const getAllProductsForCSV = async (rows) => {
    setIsLoading(true);
    try {
      const response = await productApi.getAllForCSV(rows);
      return response;
    } catch (err) {
      throw err; // Let the component handle the error
    } finally {
      setIsLoading(false);
    }
  };

    /**
     * Get all Products
     */
    const getAllProducts = async (page = 0, rows = 10, sortField = "name", sortOrder = 1,filter="") => {
        try {
            setIsLoading(true);
            const response = await productApi.getAll(page, rows, sortField, sortOrder ,filter);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * 
    * Get Product Keys
    */
    const getProductKeys = async () => {
        try {
            setIsLoading(true);
            const response = await productApi.getKeys();
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    /**
    * Get products by distributer id
    */
    const getProductsByDistributerId = async (distributerId) => {
        try {
            setIsLoading(true);
            const response = await productApi.getByDistributerId(distributerId);
            return response;
        } finally {
            setIsLoading(false);
        }
    };

    return {
        createProduct,
        deleteProduct,
        importFromCSV,
        getAllProducts,
        getAllProductsForCSV,
        updateProduct,
        getProductsByDistributerId,
        isLoading,
        getProductKeys
    };
};