/**
 * @module Routes/TransactionRoutes
 * @version 1.0.1
 * 
 * @description
 * This file defines the routes for the Transaction entity, including operations to 
 * create, retrieve, and analyze transactions, as well as handle pending transactions.
 * Routes are organized by REST methods for clarity and maintainability.
 */

const express = require("express");
const router = express.Router();

/**
 * Importing Controller Functions
 * These functions handle the business logic for Transaction routes.
 */
const {
  createTransaction,
  getAllTransactions,
  createPendingTransaction,
  getPendingOrders,
  calculateTransactionStatistics,
  removePendingTransaction,
  deleteTransaction,
  getTransactionsByStatus,
  getTransactionsReport,
  getCustomerLedger,
  receiveCustomerPayment,
  getProductMovers,
} = require("../controllers/transaction.controller");

const {
  createRefund,
  getRefundsForTransaction,
  listRefunds,
  voidRefund
} = require('../controllers/refund.controller')
//
// Route Definitions
//

/**
 * GET Routes
 */

/**
 * @route GET /transactions
 * @description Retrieve all transactions
 * @access Private
 */
router.get('/transactions', getAllTransactions);

/**
 * @route GET /transactions/pending
 * @description Retrieve all pending transactions
 * @access Private
 */
router.get('/transactions/pending', getPendingOrders);

/**
 * @route GET /transactions/statistics
 * @description Retrieve statistics
 * @access Private (Requires "view" permission)
 */
router.get('/transactions/statistics', calculateTransactionStatistics);

/**
 * @route GET /transactions/status/:status
 * @description Retrieve transactions filtered by status (paid | pending | delete)
 * @access Private
 */
router.get("/transactions/status/:status", getTransactionsByStatus);

/**
 * @route GET /transactions/report
 * @description Report by sub-user and precise date/time range with pagination & totals
 * @query createdBy, startDate, endDate, page, rows, sortField, sortOrder, filter
 * @access Private
 */
router.get("/transactions/report", getTransactionsReport);

/**
 * @route GET /transactions/ledger/:customerId
 * @description Phase 5 (khata): customer outstanding balance + credit transactions
 * @access Private
 */
router.get("/transactions/ledger/:customerId", getCustomerLedger);

/**
 * @route GET /transactions/movers
 * @description Phase 7: fast/slow movers — units sold per product over a date range
 * @query startDate, endDate (YYYY-MM-DD; default last 30 days)
 * @access Private
 */
router.get("/transactions/movers", getProductMovers);

/**
 * POST Routes
 */

/**
 * @route POST /transactions/receive-payment
 * @description Phase 5 (khata): apply a payment (FIFO) against a customer's outstanding credit
 * @body { customerId, amount }
 * @access Private
 */
router.post("/transactions/receive-payment", receiveCustomerPayment);

/**
 * @route POST /transactions
 * @description Create a new transaction
 * @access Private
 */
router.post('/transactions', createTransaction);

/**
 * @route POST /transactions/pending
 * @description Create a pending transaction
 * @access Private
 */
router.post('/transactions/pending', createPendingTransaction);

/**
 * DELETE Routes
 */

/**
 * @route DELETE /transactions/pending/:id
 * @description Remove a single pending transaction by ID (if status is "pending")
 * @access Private
 */
router.delete('/transactions/pending/:id', removePendingTransaction);

/**
 * @route DELETE /transactions/:id
 * @description Soft delete a non-pending transaction by marking status="delete"
 * @access Private
 */
router.delete("/transactions/:id", deleteTransaction);


router.post("/transactions/:id/refunds", createRefund);
router.get("/transactions/:id/refunds", getRefundsForTransaction);
router.get("/refunds", listRefunds);
router.post("/refunds/:refundId/void", voidRefund);

//
// Export Router
//
module.exports = router;
