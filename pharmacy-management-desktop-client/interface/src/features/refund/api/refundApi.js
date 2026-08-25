import { apiClient } from "../../../utils/api/apiClient";

export const refundApi = {
    createRefund: async (transactionId, refundData) => {
        try {
            if (!transactionId) {
                throw new Error("Transaction ID is required");
            }

            if (!refundData) {
                throw new Error("Refund data is required");
            }

            console.log("Creating refund with:", { transactionId, refundData });

            const response = await apiClient.post(
                `transactions/${transactionId}/refunds`,
                refundData
            );

            console.log("Refund API response:", response);
            return response?.data;
        } catch (error) {
            console.error("Create refund API error:", error);

            // Enhanced error handling
            if (error.response) {
                // Server responded with error status
                console.error("Server error response:", error.response.data);
                console.error("Status:", error.response.status);

                const serverMessage = error.response.data?.message || 'Server error occurred';
                const enhancedError = new Error(serverMessage);
                enhancedError.response = error.response;
                throw enhancedError;
            } else if (error.request) {
                // Network error
                console.error("Network error:", error.request);
                const networkError = new Error("Network error - please check your connection");
                networkError.request = error.request;
                throw networkError;
            } else {
                // Other error
                console.error("Request setup error:", error.message);
                throw error;
            }
        }
    },

    getRefunds: async (transactionId) => {
        try {
            if (!transactionId) {
                throw new Error("Transaction ID is required");
            }

            const response = await apiClient.get(`transactions/${transactionId}/refunds`);
            return response?.data;
        } catch (error) {
            console.error("Get refunds API error:", error);

            if (error.response) {
                const serverMessage = error.response.data?.message || 'Failed to fetch refunds';
                const enhancedError = new Error(serverMessage);
                enhancedError.response = error.response;
                throw enhancedError;
            }
            throw error;
        }
    },

    listRefunds: async (params = {}) => {
        try {
            // Build query string from params
            const queryParams = new URLSearchParams();

            Object.entries(params).forEach(([key, value]) => {
                if (value !== null && value !== undefined && value !== '') {
                    queryParams.append(key, value.toString());
                }
            });

            const queryString = queryParams.toString();
            const url = queryString ? `refunds?${queryString}` : 'refunds';

            const response = await apiClient.get(url);
            return response?.data;
        } catch (error) {
            console.error("List refunds API error:", error);

            if (error.response) {
                const serverMessage = error.response.data?.message || 'Failed to fetch refund list';
                const enhancedError = new Error(serverMessage);
                enhancedError.response = error.response;
                throw enhancedError;
            }
            throw error;
        }
    },

    voidRefund: async (refundId) => {
        try {
            if (!refundId) {
                throw new Error("Refund ID is required");
            }

            const response = await apiClient.post(`refunds/${refundId}/void`);
            return response?.data;
        } catch (error) {
            console.error("Void refund API error:", error);

            if (error.response) {
                const serverMessage = error.response.data?.message || 'Failed to void refund';
                const enhancedError = new Error(serverMessage);
                enhancedError.response = error.response;
                throw enhancedError;
            }
            throw error;
        }
    }
};