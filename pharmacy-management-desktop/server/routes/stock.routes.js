/**
 * @module Routes/StockRoutes
 * @version 1.1.0
 * 
 * @description
 * This file defines the routes for the Stock entity, including operations to 
 * create, retrieve, update, and delete stock items. It also includes specialized
 * routes for fetching filtered stock details by distributor, expiry date, and 
 * low stock conditions. All stock operations are now integrated with automatic
 * history tracking for comprehensive audit trail functionality.
 */

const express = require("express");
const router = express.Router();

/**
 * Importing Controller Functions
 * These functions handle the business logic for Stock routes.
 */
const {
  createStock,
  getStock,
  updateStock,
  deleteStock,
  getStockByDistributorId,
  getStockByExpiryDate,
  getExpiryReport,
  getStockValuation,
  getLowStockByDistributorId,
  getLowStock,
  getOutOfStock,
  bulkStock,
  processBulkStockUpdate,
  processBulkStockCreation,
  getStockForBulkUpdate,
  searchMedicinesForDropdown,
} = require("../controllers/stock.controller");

/**
 * Importing Middleware
 * Authentication and authorization middleware for secure access control.
 */
// const { authenticateToken, authorizeRole } = require('../middleware/auth');

/**
 * Apply Global Middleware
 * All stock routes require authentication
 */
// router.use(authenticateToken);

//
// Route Definitions
//

/**
 * GET Routes
 */
// add route

/**
 * @route GET /stock
 * @description Retrieve all stock items with advanced filtering and pagination
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: product.name)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter across multiple fields
 * @query {string} category - Filter by product category (default: "*" for all)
 * @query {string} barcode - Filter by barcode or QR code for scanning functionality
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} Paginated list of stock items with embedded product and distributor details
 */
router.get("/stock", getStock);

/**
 * @route GET /stock/low-stock
 * @description Retrieve stock items that are at or below their warning threshold
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: product.name)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} List of stock items with low inventory levels
 */
router.get("/stock/low-stock", getLowStock);

/**
 * @route GET /stock/low-stock/distributor/:id
 * @description Retrieve low stock items filtered by specific distributor
 * @param {string} id - The unique identifier of the distributor
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: product.name)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} Low stock items from the specified distributor
 */
router.get("/stock/low-stock/distributor/:id", getLowStockByDistributorId);

/**
 * @route GET /stock/out-of-stock
 * @description Retrieve stock items that are completely out of stock (quantity = 0)
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: product.name)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} List of out-of-stock items requiring immediate attention
 */
router.get("/stock/out-of-stock", getOutOfStock);

/**
 * @route GET /stock/distributor/:id
 * @description Retrieve all stock items from a specific distributor
 * @param {string} id - The unique identifier of the distributor
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: product.name)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} All stock items supplied by the specified distributor
 */
router.get("/stock/distributor/:id", getStockByDistributorId);

/**
 * @route GET /stock/expiry/:days
 * @description Retrieve stock items expiring within specified number of days
 * @param {number} days - Number of days to check for upcoming expiration
 * @query {number} page - Page number for pagination (default: 0)
 * @query {number} rows - Number of items per page (default: 10)
 * @query {string} sortField - Field to sort by (default: expiryDate)
 * @query {number} sortOrder - Sort order: 1 for ascending, -1 for descending (default: 1)
 * @query {string} filter - Global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} Stock items expiring within the specified timeframe
 */
router.get("/stock/expiry/:days", getStockByExpiryDate);

/**
 * @route GET /stock/expiry-report
 * @description Expiry dashboard: expired + near-expiry stock bucketed into
 *   expired / <=30d / <=90d, each with daysToExpiry and writeOffValue.
 * @query {string} filter - Optional global search text filter
 * @access Private (Requires "view" permission for stock)
 * @returns {Object} { generatedAt, buckets: { expired, within30, within90 } }
 */
router.get("/stock/expiry-report", getExpiryReport);

/**
 * @route GET /stock/valuation
 * @description Phase 7: stock valuation (Σ qty×cost), retail value, potential profit, per-category breakdown.
 * @access Private (Requires "view" permission for stock)
 */
router.get("/stock/valuation", getStockValuation);

/**
 * @route GET /stock/bulk-update/distributor/:id
 * @description Get all stock items from a distributor for bulk editing
 * @param {string} id - The unique identifier of the distributor
 * @access Private (Requires "edit" permission for stock)
 * @returns {Object} All stock items from distributor with editable fields
 */
router.get("/stock/bulk-update/distributor/:id", getStockForBulkUpdate);

//
// POST Routes
//

/**
 * @route POST /stock
 * @description Create a new stock item with automatic history tracking
 * @body {Object} stockData - Complete stock information including:
 *   - product_id: Reference to the product
 *   - distributor_id: Reference to the distributor
 *   - stock: Regular stock quantity
 *   - bonusStock: Bonus stock quantity
 *   - retailPrice: Retail selling price
 *   - tradePrice: Trade/wholesale price
 *   - purchasePrice: Purchase cost price
 *   - stockWarning: Low stock warning threshold
 *   - decreaseSalePercent: Discount percentage allowed
 *   - withHoldingTax: Tax withholding percentage
 *   - batchNumber: Batch identification number
 *   - expiryDate: Product expiration date
 *   - barcode: Barcode for scanning (auto-generated if not provided)
 *   - qrCode: QR code for scanning (auto-generated if not provided)
 *   - reason: Reason for stock creation (for audit trail)
 * @access Private (Requires "create" permission for stock)
 * @returns {Object} Created stock item with generated ID and embedded references
 */

router.post("/stock", createStock);

/**
 * @route POST /stock/bulk-stock
 * @description Perform bulk stock quantity adjustments with batch processing
 * @body {Object} bulkData - Bulk adjustment information:
 *   - adjustments: Array of adjustment objects with stockId, newStock, adjustmentType
 *   - reason: Common reason for all adjustments (for audit trail)
 * @access Private (Requires "edit" permission for stock and may require admin role)
 * @returns {Object} Results summary with successful and failed adjustments
 */
router.post("/stock/bulk-stock", bulkStock);

/**
 * @route POST /stock/bulk-update/process
 * @description Process bulk stock updates with progress tracking
 * @body {Object} bulkUpdateData - Bulk update information:
 *   - distributorId: The distributor ID
 *   - updates: Array of stock update objects with stockId and new values
 *   - reason: Common reason for all updates (for audit trail)
 * @access Private (Requires "edit" permission for stock)
 * @returns {Object} Results summary with progress and success/failure details
 */
router.post("/stock/bulk-update/process", processBulkStockUpdate);
//
router.post("/stock/bulk-create",processBulkStockCreation);
//
// PUT Routes
//

/**
 * @route PUT /stock/:id
 * @description Update an existing stock item with comprehensive change tracking
 * @param {string} id - The unique identifier of the stock item to update
 * @body {Object} updateData - Fields to update (partial update supported):
 *   - product_id: New product reference
 *   - distributor_id: New distributor reference
 *   - totalStock: Updated total stock quantity
 *   - retailPrice: Updated retail price
 *   - tradePrice: Updated trade price
 *   - purchasePrice: Updated purchase price
 *   - stockWarning: Updated warning threshold
 *   - decreaseSalePercent: Updated discount percentage
 *   - withHoldingTax: Updated tax percentage
 *   - batchNumber: Updated batch number
 *   - expiryDate: Updated expiration date
 *   - barcode: Updated barcode
 *   - qrCode: Updated QR code
 *   - reason: Reason for the update (for audit trail)
 * @access Private (Requires "edit" permission for stock)
 * @returns {Object} Updated stock item with change summary and embedded references
 */
router.put("/stock/:id", updateStock);

//
// DELETE Routes
//

/**
 * @route DELETE /stock/:id
 * @description Soft delete a stock item with mandatory reason for audit compliance
 * @param {string} id - The unique identifier of the stock item to delete
 * @body {Object} deleteData - Deletion information:
 *   - reason: Mandatory reason for deletion (for audit trail)
 * @access Private (Requires "delete" permission for stock)
 * @returns {Object} Confirmation of deletion with final stock snapshot
 */
router.delete("/stock/:id", deleteStock);


//Medicine route
router.get('/stock/search-medicines', searchMedicinesForDropdown);
// Export Router
//
module.exports = router;