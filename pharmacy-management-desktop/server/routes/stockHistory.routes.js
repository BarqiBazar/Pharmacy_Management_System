/**
 * @module Routes/StockHistoryRoutes
 * @version 1.0.0
 * 
 * @description
 * This file defines the routes for the Stock History entity, including operations to 
 * retrieve stock history records with advanced filtering, pagination, and statistical
 * analysis. Routes provide comprehensive audit trail functionality for stock operations,
 * tracking all changes made to stock items including who made changes, when they were made,
 * and what specific modifications occurred.
 */

const express = require("express");
const router = express.Router();

/**
 * Importing Controller Functions
 * These functions handle the business logic for Stock History routes.
 */
const {
  getStockHistory,
  getStockHistoryByStockId,
  getStockHistoryStats
} = require("../controllers/stockHistory.controller");

/**
 * Importing Middleware
 * Authentication and authorization middleware for secure access control.
 */
// const { authenticateToken, authorizeRole } = require('../middleware/auth');

/**
 * Apply Global Middleware
 * All stock history routes require authentication
 */
// router.use(authenticateToken);

//
// Route Definitions
//

/**
 * GET Routes
 */

/**
 * @route GET /stock-history
 * @description Retrieve stock history with comprehensive filtering and pagination
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: createdAt)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: -1)
 * @query {string} filter - Global search text filter across multiple fields
 * @query {string} action - Filter by specific action type (CREATE, UPDATE, DELETE, STOCK_ADJUSTMENT, etc.)
 * @query {string} stockId - Filter by specific stock item ID
 * @query {string} startDate - Filter records from this date (YYYY-MM-DD format)
 * @query {string} endDate - Filter records until this date (YYYY-MM-DD format)
 * @query {string} userId - Filter by user ID who performed the action (admin only)
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} Paginated list of stock history entries with metadata
 */
router.get("/stock-history", getStockHistory);

/**
 * @route GET /stock-history/stats
 * @description Retrieve comprehensive statistics and analytics for stock history
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} Statistical summary including:
 *   - total_entries: Total number of history records
 *   - actions: Breakdown of actions by type with counts
 *   - recent_activity: Last 10 recent history entries
 *   - top_users: Users with most activity
 *   - date_range: Oldest and newest record timestamps
 */
router.get("/stock-history/stats", getStockHistoryStats);

/**
 * @route GET /stock-history/stock/:stockId
 * @description Retrieve complete history for a specific stock item
 * @param {string} stockId - The unique identifier of the stock item
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} Chronological history of all changes made to the specified stock item
 */
router.get("/stock-history/stock/:stockId", getStockHistoryByStockId);

/**
 * @route GET /stock-history/action/:actionType
 * @description Retrieve history filtered by specific action type
 * @param {string} actionType - The action type to filter by (CREATE, UPDATE, DELETE, etc.)
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: createdAt)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: -1)
 * @query {string} filter - Global search text filter
 * @query {string} startDate - Filter records from this date
 * @query {string} endDate - Filter records until this date
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} Filtered history entries by action type
 */
router.get("/stock-history/action/:actionType", getStockHistory);

/**
 * @route GET /stock-history/user/:userId
 * @description Retrieve history of actions performed by a specific user
 * @param {string} userId - The unique identifier of the user
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: createdAt)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: -1)
 * @query {string} filter - Global search text filter
 * @query {string} startDate - Filter records from this date
 * @query {string} endDate - Filter records until this date
 * @access Private (Admin only or own user records)
 * @returns {Object} History entries for the specified user
 */
router.get("/stock-history/user/:userId", getStockHistory);

/**
 * @route GET /stock-history/date-range
 * @description Retrieve history within a specific date range
 * @query {string} startDate - Start date for the range (required, YYYY-MM-DD format)
 * @query {string} endDate - End date for the range (required, YYYY-MM-DD format)
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: createdAt)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: -1)
 * @query {string} filter - Global search text filter
 * @query {string} action - Filter by action type
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} History entries within the specified date range
 */
router.get("/stock-history/date-range", getStockHistory);

/**
 * @route GET /stock-history/product/:productName
 * @description Retrieve history for all stock items of a specific product
 * @param {string} productName - The name of the product (URL encoded)
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: createdAt)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: -1)
 * @query {string} filter - Global search text filter
 * @query {string} startDate - Filter records from this date
 * @query {string} endDate - Filter records until this date
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} History entries for all stock items of the specified product
 */
router.get("/stock-history/product/:productName", getStockHistory);

/**
 * @route GET /stock-history/recent
 * @description Retrieve most recent stock history activities
 * @query {number} limit - Number of recent entries to fetch (default: 20, max: 100)
 * @query {string} action - Filter by action type
 * @access Private (Requires "view" permission for stock history)
 * @returns {Object} List of most recent stock history activities
 */
router.get("/stock-history/recent", getStockHistory);

/**
 * @route GET /stock-history/export
 * @description Export stock history data for reporting and analysis
 * @query {string} format - Export format (csv, excel, pdf) (default: csv)
 * @query {string} startDate - Start date for export range
 * @query {string} endDate - End date for export range
 * @query {string} action - Filter by action type
 * @query {string} userId - Filter by user ID
 * @query {string} stockId - Filter by stock ID
 * @access Private (Admin or requires "export" permission)
 * @returns {File} Exported file in the requested format
 */
// router.get("/stock-history/export", exportStockHistory); // To be implemented

//
// POST Routes
//
// Note: Stock history is typically read-only as it's generated automatically
// by the system when stock operations occur. Manual history creation is
// generally not allowed for audit integrity.

//
// PUT Routes
//
// Note: Stock history records should not be updated after creation
// to maintain audit trail integrity. If corrections are needed,
// new history entries should be created instead.

//
// DELETE Routes
//
// Note: Stock history records should not be deleted to maintain
// complete audit trail. If data retention policies require cleanup,
// it should be handled by automated processes with proper archiving.

//
// Export Router
//
module.exports = router;