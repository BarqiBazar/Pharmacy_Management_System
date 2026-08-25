/**
 * @module Routes/SettingsRoutes
 * @version 1.0.0
 * 
 * @description
 * This file defines the routes for the Settings entity, including operations
 * to create and retrieve application settings. Routes are organized
 * by REST methods to ensure clarity and avoid conflicts.
 */

const express = require("express");
const { createSettings, getSettings } = require("../controllers/settings.controller");
const router = express.Router();

//
// Route Definitions
//

/**
 * GET Routes
 */

/**
 * @route GET /settings
 * @description Retrieve application settings
 * @access Private
 */
router.get("/settings", getSettings);

/**
 * POST Routes
 */

/**
 * @route POST /settings
 * @description Create or update application settings
 * @access Private
 */
router.post("/settings", createSettings);

//
// Export Router
//
module.exports = router;
