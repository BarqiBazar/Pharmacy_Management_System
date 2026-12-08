/**
 * @module Routes/CloudSyncRoutes
 * @description Routes for Cloud Sync (CouchDB) settings.
 */

const express = require("express");
const {
  getCloudSync,
  testCloudSync,
  saveCloudSync,
  lockCloudSync,
  unlockCloudSync,
} = require("../controllers/cloudSync.controller");
const router = express.Router();

router.get("/cloud-sync", getCloudSync);
router.post("/cloud-sync/test", testCloudSync);
router.put("/cloud-sync", saveCloudSync);
router.post("/cloud-sync/lock", lockCloudSync);
router.post("/cloud-sync/unlock", unlockCloudSync);

module.exports = router;
