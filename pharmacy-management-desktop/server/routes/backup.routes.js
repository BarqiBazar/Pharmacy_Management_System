/**
 * @module Routes/BackupRoutes
 * @description Routes for the local backup feature.
 */

const express = require("express");
const { getBackupStatus, createBackup } = require("../controllers/backup.controller");
const router = express.Router();

/**
 * @route GET /backup/status
 * @description Current backup frequency, location, last-run time and recent backups
 * @access Private (admin or settings permission)
 */
router.get("/backup/status", getBackupStatus);

/**
 * @route POST /backup/run
 * @description Trigger a backup immediately
 * @access Private (admin or settings.edit)
 */
router.post("/backup/run", createBackup);

module.exports = router;
