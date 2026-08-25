/**
 * @module Routes/DistributorRoutes
 * @version 1.1.0
 *
 * @description
 * This file defines the routes for the Distributor entity, including operations
 * to create, retrieve, update, and delete distributors. Routes are organized
 * by REST methods to ensure clarity and avoid conflicts.
 */

const express = require("express");
const router = express.Router();

/**
 * Importing Controller Functions
 * These functions handle the business logic for Distributor routes.
 */
const {
  createDistributor,
  getDistributors,
  deleteDistributor,
  editDistributor,
  payDistributor,
} = require("../controllers/distributor.controller");

//
// Route Definitions
//

/**
 * GET Routes
 */

/**
 * @route GET /distributors
 * @description Retrieve all distributors
 * @access Private
 */
router.get("/distributors", getDistributors);

/**
 * POST Routes
 */

/**
 * @route POST /distributors
 * @description Create a new distributor
 * @access Private
 */
router.post("/distributors", createDistributor);

/**
 * @route POST /distributors/pay
 * @description Record a payment for a distributor ledger entry (by stockId or batchNumber)
 * @access Private
 */
router.post("/distributors/pay", payDistributor);

/**
 * PUT Routes
 */

/**
 * @route PUT /distributor/:id
 * @description Update an existing distributor by its ID
 * @param {string} id - The unique identifier of the distributor
 * @access Private
 */
router.put("/distributor/:id", editDistributor);

/**
 * DELETE Routes
 */

/**
 * @route DELETE /distributor/:id
 * @description Delete a distributor by its ID
 * @param {string} id - The unique identifier of the distributor
 * @access Private
 */
router.delete("/distributor/:id", deleteDistributor);

//
// Export Router
//
module.exports = router;
