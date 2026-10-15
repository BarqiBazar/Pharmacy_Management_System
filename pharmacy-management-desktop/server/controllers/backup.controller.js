/**
 * @module Controllers/Backup
 * @description Endpoints for the local backup feature: read status and trigger a
 * manual backup. Auto backups run on a schedule in utils/backup.js.
 */

const { runBackup, getStatus } = require("../utils/backup");
const { logError } = require("../utils/logger");

// Backup is a machine-level/admin concern. Allow the admin, or a staff member
// who has been granted settings.edit permission.
const canManageBackup = (user) =>
  user?.role === "admin" || !!user?.permissions?.settings?.edit;

const getBackupStatus = async (req, res) => {
  try {
    if (!canManageBackup(req.user) && !req.user?.permissions?.settings?.view) {
      return res.status(403).json({ message: "Forbidden access" });
    }
    const status = await getStatus();
    res.status(200).json(status);
  } catch (err) {
    logError(`BACKUP CONTROLLER - STATUS: ${err.message}`);
    res.status(500).json({ message: "Failed to read backup status." });
  }
};

const createBackup = async (req, res) => {
  try {
    if (!canManageBackup(req.user)) {
      return res.status(403).json({ message: "Forbidden access" });
    }
    const result = await runBackup("manual");
    res.status(200).json({
      message: "Backup created successfully",
      ...result,
    });
  } catch (err) {
    logError(`BACKUP CONTROLLER - RUN: ${err.message}`);
    const status = /in progress/i.test(err.message) ? 409 : 500;
    res
      .status(status)
      .json({ message: err.message || "Failed to create backup." });
  }
};

module.exports = {
  getBackupStatus,
  createBackup,
};
