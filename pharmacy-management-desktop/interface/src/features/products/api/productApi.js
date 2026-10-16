import { apiClient } from '../../../utils/api/apiClient';

/**
 * Product API service
 */
export const productApi = {
    create: async (formData) => {
        // Ensure only category_id is sent, not the whole category object
        const {
            name,
            category,
            category_id,
            formula,
            company,
            packing,
            doses,
            shelfNumber,
            strength,
            dosageForm,
            scheduleFlag,
            barcode,
            uses,
            sideEffects,
        } = formData;
        const payload = {
            name,
            category_id: category_id || category?._id || category?.id,
            formula,
            company,
            packing,
            doses,
            shelfNumber,
            strength,
            dosageForm,
            scheduleFlag,
            barcode,
            uses,
            sideEffects,
        };
        const response = await apiClient.post('products', payload);
        return response.data;
    },

    update: async (productId, formData) => {
        const {
            name,
            category,
            category_id,
            formula,
            company,
            packing,
            doses,
            shelfNumber,
            strength,
            dosageForm,
            scheduleFlag,
            barcode,
            uses,
            sideEffects,
        } = formData;
        const payload = {
            name,
            category_id: category_id || category?._id || category?.id,
            formula,
            company,
            packing,
            doses,
            shelfNumber,
            strength,
            dosageForm,
            scheduleFlag,
            barcode,
            uses,
            sideEffects,
        };
        const response = await apiClient.put(`product/${productId}`, payload);
        return response.data;
    },
    getAll: async (page = 0, rows = 10, sortField, sortOrder, filter) => {
        const response = await apiClient.get(
            `products?page=${page}&rows=${rows}&sortField=${sortField}&sortOrder=${sortOrder}&filter=${filter}`
        );
        return response.data;
    },
  // Fixed CSV export API call
  getAllForCSV: async (rows) => {
    try {
      const params = {};
      
      if (rows && rows !== "all") {
        const parsed = parseInt(rows);
        if (!isNaN(parsed) && parsed > 0) {
          params.rows = parsed;
        }
      }
      // If rows is "all" or invalid, don't add params.rows at all
      
      const response = await apiClient.get("products/csv", { params });
      return response.data;
    } catch (error) {
      console.error("Error fetching CSV products:", error);
      throw error;
    }
  },

  // Fixed CSV import API call
  importCSV: async (products) => {
    const response = await apiClient.post("products/import", { products });
    return response.data;
  },


    getKeys: async () => {
        const response = await apiClient.get('products/keys');
        return response.data;
    },

    getByDistributerId: async (distributerId) => {
        const response = await apiClient.get(`/product/distributor/${distributerId}`);

        return response.data;
    },

    delete: async (productId) => {
        const response = await apiClient.delete(`product/${productId}`);
        return response.data;
    }
};