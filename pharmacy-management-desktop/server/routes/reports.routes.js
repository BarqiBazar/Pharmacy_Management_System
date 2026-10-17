/**
 * @module Routes/ReportsRoutes
 * @version 1.1.0
 *
 * @description
 * Reporting endpoints (sales summary, inventory ledger, etc.)
 */

const express = require("express");
const router = express.Router();

const {
    salesReport,
    dailyInventoryLedger,
    dailySummary,
    periodSummary,
} = require("../controllers/reports.controller");

/**
 * @route GET /reports/sales/summary
 * @query startDate, endDate, createdBy
 * @access Private
 *
 * Example:
 *   GET /reports/sales/summary?startDate=2025-09-01&endDate=2025-09-30
 */
router.get("/reports/sales/summary", salesReport);

/**
 * @route GET /reports/inventory/daily-ledger
 * @query startDate, endDate, search, staff, distributor, category, company, page, rows
 * @access Private
 *
 * Example:
 *   GET /reports/inventory/daily-ledger?startDate=2025-09-01&endDate=2025-09-30&distributor=123&category=abc
 */
router.get("/reports/inventory/daily-ledger", dailyInventoryLedger);

/**
 * @route GET /reports/daily-summary
 * @query date (YYYY-MM-DD, defaults to today)
 * @access Private
 */
router.get("/reports/daily-summary", dailySummary);
router.get("/reports/period-summary", periodSummary);

module.exports = router;
