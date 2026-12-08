/**
 * @module Controllers/CloudSync
 * @description Cloud Sync (CouchDB) settings endpoints. Admin only.
 */

const cloudSync = require("../utils/cloudSync");
const { runBackup } = require("../utils/backup");
const { logError } = require("../utils/logger");

const handle = (action) => async (req, res) => {
  if (req.user?.role !== "admin") return res.status(403).json({ message: "Forbidden access" });
  try {
    res.status(200).json(await action(req.body || {}));
  } catch (err) {
    if (!err.status) logError(`CLOUD SYNC CONTROLLER: ${err.message}`);
    res.status(err.status || 500).json({ message: err.status ? err.message : "Cloud Sync request failed." });
  }
};

module.exports = {
  getCloudSync: handle(() => cloudSync.getStatus()),
  testCloudSync: handle(async (body) => {
    await cloudSync.testConnection(body);
    return { message: "Connection successful" };
  }),
  saveCloudSync: handle(async (body) => {
    await cloudSync.save(body, () => runBackup("before-cloud-sync"));
    return { message: "Cloud Sync saved" };
  }),
  lockCloudSync: handle(async ({ lockPassword }) => {
    await cloudSync.lock(lockPassword);
    return { message: "Section locked" };
  }),
  unlockCloudSync: handle(async ({ lockPassword }) => {
    await cloudSync.unlock(lockPassword);
    return { message: "Section unlocked" };
  }),
};
