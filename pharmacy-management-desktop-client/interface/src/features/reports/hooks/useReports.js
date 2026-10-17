// src/hooks/useReports.js
import { useState, useCallback } from "react";
import { reportApi } from "../api/reportApi";

export const useReports = () => {
    const [isLoading, setIsLoading] = useState(false);

    const getSalesSummary = useCallback(async (params = {}) => {
        try { setIsLoading(true); return await reportApi.getSalesSummary(params); }
        finally { setIsLoading(false); }
    }, []);

    const exportSalesSummary = useCallback(async (params = {}, format = "pdf") => {
        try {
            setIsLoading(true);
            const blob = await reportApi.exportSalesSummary(params, format);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            const ts = new Date().toISOString().split("T")[0];
            const ext = format === "excel" ? "xlsx" : format;
            link.download = `sales-summary-${ts}.${ext}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            return true;
        } finally { setIsLoading(false); }
    }, []);

    const getDailyInventoryLedger = useCallback(async (params = {}) => {
        try { setIsLoading(true); return await reportApi.getDailyInventoryLedger(params); }
        finally { setIsLoading(false); }
    }, []);

    const exportDailyInventoryLedger = useCallback(async (params = {}, format = "excel") => {
        try {
            setIsLoading(true);
            const blob = await reportApi.exportDailyInventoryLedger(params, format);
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            const ts = new Date().toISOString().split("T")[0];
            const ext = format === "excel" ? "xlsx" : format;
            link.download = `daily-inventory-ledger-${ts}.${ext}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            return true;
        } finally { setIsLoading(false); }
    }, []);

    const getStockValuation = async () => reportApi.getStockValuation();
    const getDailySummary = async (date) => reportApi.getDailySummary(date);
    const getPeriodSummary = async (period, date) => reportApi.getPeriodSummary(period, date);

    return {
        isLoading,
        getDailySummary,
        getStockValuation,
        getPeriodSummary,
        getSalesSummary,
        exportSalesSummary,
        getDailyInventoryLedger,
        exportDailyInventoryLedger,
    };
};
