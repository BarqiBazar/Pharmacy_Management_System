import { useState } from "react";
import { refundApi } from "../api/refundApi";

export const useRefund = () => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const clearError = () => setError(null);

    const createRefund = async (transactionId, refundData) => {
        try {
            setIsLoading(true);
            setError(null);

            // Validate input
            if (!transactionId) {
                throw new Error("Transaction ID is required");
            }

            if (!refundData || !refundData.items || !Array.isArray(refundData.items)) {
                throw new Error("Refund items are required");
            }

            if (refundData.items.length === 0) {
                throw new Error("At least one item must be selected for refund");
            }

            // Validate each item
            for (const item of refundData.items) {
                if (!item.stock_id) {
                    throw new Error("Stock ID is required for each item");
                }

                const hasRefundQty = Number(item.refundQty || 0) > 0;
                const hasRefundSubUnits = Number(item.refundSubUnits || 0) > 0;

                if (!hasRefundQty && !hasRefundSubUnits) {
                    throw new Error("Refund quantity must be greater than 0");
                }
            }

            console.log("useRefund: Creating refund with data:", { transactionId, refundData });
            const response = await refundApi.createRefund(transactionId, refundData);
            console.log("useRefund: Got response:", response);
            return response;
        } catch (err) {
            console.error("useRefund: Error creating refund:", err);
            const errorMessage = err.response?.data?.message || err.message || "Failed to create refund";
            setError(errorMessage);
            throw err; // Re-throw the original error to preserve error response
        } finally {
            setIsLoading(false);
        }
    };

    const getRefunds = async (transactionId) => {
        try {
            setIsLoading(true);
            setError(null);

            if (!transactionId) {
                throw new Error("Transaction ID is required");
            }

            const response = await refundApi.getRefunds(transactionId);
            return response;
        } catch (err) {
            const errorMessage = err.response?.data?.message || err.message || "Failed to fetch refunds";
            setError(errorMessage);
            throw new Error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const listRefunds = async (params = {}) => {
        try {
            setIsLoading(true);
            setError(null);

            const response = await refundApi.listRefunds(params);
            return response;
        } catch (err) {
            const errorMessage = err.response?.data?.message || err.message || "Failed to fetch refund list";
            setError(errorMessage);
            throw new Error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    const voidRefund = async (refundId) => {
        try {
            setIsLoading(true);
            setError(null);

            if (!refundId) {
                throw new Error("Refund ID is required");
            }

            const response = await refundApi.voidRefund(refundId);
            return response;
        } catch (err) {
            const errorMessage = err.response?.data?.message || err.message || "Failed to void refund";
            setError(errorMessage);
            throw new Error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    return {
        isLoading,
        error,
        clearError,
        createRefund,
        getRefunds,
        listRefunds,
        voidRefund,
    };
};