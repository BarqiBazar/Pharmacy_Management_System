/**
 * @module Routes/ProcedureRoutes
 * @version 1.0.0
 * 
 * @description
 * This file defines the routes for the Procedure entity, including operations
 * to create, retrieve, update, and delete procedures. Routes are organized
 * by REST methods to ensure clarity and avoid conflicts.
 */

const express = require("express");
const router = express.Router();

/**
 * Importing Controller Functions
 * These functions handle the business logic for Procedure routes.
 */
const {
    createProcedure,
    getProcedures,
    updateProcedure,
    deleteProcedure,
} = require("../controllers/procedure.controller");

//
// Route Definitions
//

/**
 * GET Routes
 */

/**
 * @route GET /procedures
 * @description Retrieve all procedures
 * @access Private
 */
router.get("/procedures", getProcedures);

/**
 * POST Routes
 */

/**
 * @route POST /procedures
 * @description Create a new procedure
 * @access Private
 */
router.post("/procedures", createProcedure);

/**
 * PUT Routes
 */

/**
 * @route PUT /procedure/:id
 * @description Update an existing procedure by its ID
 * @param {string} id - The unique identifier of the procedure
 * @access Private
 */
router.put("/procedure/:id", updateProcedure);

/**
 * DELETE Routes
 */

/**
 * @route DELETE /procedure/:id
 * @description Delete a procedure by its ID
 * @param {string} id - The unique identifier of the procedure
 * @access Private
 */
router.delete("/procedure/:id", deleteProcedure);

//
// Export Router
//
module.exports = router;
