/**
 * @module Routes/DiseaseRoutes
 * @version 1.0.0
 *
 * @description
 * Routes for Disease entity (create, retrieve, update, delete).
 * Mirrors Category routing style to avoid conflicts.
 */

const express = require("express");
const router = express.Router();

const {
  createDisease,
  getDiseases,
  getDiseaseById,
  editDisease,
  deleteDisease,
} = require("../controllers/disease.controller");

/**
 * GET
 */
router.get("/diseases", getDiseases);
router.get("/disease/:id", getDiseaseById);

/**
 * POST
 */
router.post("/diseases", createDisease);

/**
 * PUT
 */
router.put("/disease/:id", editDisease);

/**
 * DELETE
 */
router.delete("/disease/:id", deleteDisease);

module.exports = router;
