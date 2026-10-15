/**
 * @module Utils/Backup
 * @version 1.0.0
 *
 * @description
 * Local, offline backup of every PouchDB database on this machine.
 *
 * Each backup is written as a timestamped folder containing one JSON file per
 * database (an array of its documents) plus a manifest. JSON dumps are used
 * instead of copying the on-disk LevelDB files so a backup can be taken safely
 * while the databases are open and in use.
 *
 * A scheduler reads the `backupFrequency` chosen in Settings
 * ("off" | "daily" | "weekly" | "monthly") and runs a backup automatically when
 * one is due. The last-run time is tracked in a small state file so the schedule
 * survives app restarts.
 */

const fs = require("fs");
const path = require("path");
const { logInfo, logError, logWarning } = require("./logger");
const { appDataPath, allDatabases, dbSettings } = require("../db/config");

// Keep at most this many backup folders on disk (oldest are pruned).
const MAX_BACKUPS = 30;

// How often the scheduler wakes up to check whether a backup is due.
const CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

const VALID_FREQUENCIES = ["off", "daily", "weekly", "monthly"];

let schedulerTimer = null;
let isRunning = false;

/**
 * Directory where backups are stored:
 * <...>/pharmacy-management-system/server/backups
 */
function getBackupDir() {
  // appDataPath points at ".../server/databases"; backups live next to it.
  return path.join(path.dirname(appDataPath), "backups");
}

function getStatePath() {
  return path.join(getBackupDir(), ".backup-state.json");
}

function ensureBackupDir() {
  const dir = getBackupDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function readState() {
  try {
    const p = getStatePath();
    if (!fs.existsSync(p)) return { lastBackupAt: null };
    return JSON.parse(fs.readFileSync(p, "utf8")) || { lastBackupAt: null };
  } catch (err) {
    logWarning(`BACKUP: could not read state file: ${err.message}`);
    return { lastBackupAt: null };
  }
}

function writeState(state) {
  try {
    ensureBackupDir();
    fs.writeFileSync(getStatePath(), JSON.stringify(state, null, 2), "utf8");
  } catch (err) {
    logError(`BACKUP: could not write state file: ${err.message}`);
  }
}

function normalizeFrequency(freq) {
  const f = typeof freq === "string" ? freq.toLowerCase().trim() : "off";
  return VALID_FREQUENCIES.includes(f) ? f : "off";
}

/**
 * Folder-safe timestamp, e.g. "2026-09-12_14-30-05".
 */
function timestampForFolder(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
  );
}

/**
 * Is a backup due given the frequency and the last time one ran?
 */
function isBackupDue(frequency, lastBackupAt, now = new Date()) {
  const freq = normalizeFrequency(frequency);
  if (freq === "off") return false;
  if (!lastBackupAt) return true; // never backed up yet

  const last = new Date(lastBackupAt);
  if (isNaN(last.getTime())) return true;

  const next = new Date(last.getTime());
  if (freq === "daily") next.setDate(next.getDate() + 1);
  else if (freq === "weekly") next.setDate(next.getDate() + 7);
  else if (freq === "monthly") next.setMonth(next.getMonth() + 1);

  return now.getTime() >= next.getTime();
}

/**
 * Remove the oldest backup folders beyond MAX_BACKUPS.
 */
function pruneOldBackups() {
  try {
    const dir = getBackupDir();
    if (!fs.existsSync(dir)) return;
    const folders = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith("pharmacy-backup-"))
      .map((d) => d.name)
      .sort(); // timestamp names sort chronologically

    const excess = folders.length - MAX_BACKUPS;
    for (let i = 0; i < excess; i++) {
      const target = path.join(dir, folders[i]);
      fs.rmSync(target, { recursive: true, force: true });
      logInfo(`BACKUP: pruned old backup ${folders[i]}`);
    }
  } catch (err) {
    logWarning(`BACKUP: prune failed: ${err.message}`);
  }
}

/**
 * Perform a backup of every database right now.
 * @param {string} trigger - "auto" | "manual" (recorded in the manifest)
 * @returns {Promise<Object>} summary { folder, path, createdAt, totalDocs, databases }
 */
async function runBackup(trigger = "manual") {
  if (isRunning) {
    throw new Error("A backup is already in progress.");
  }
  isRunning = true;

  const startedAt = new Date();
  const folderName = `pharmacy-backup-${timestampForFolder(startedAt)}`;
  const backupDir = ensureBackupDir();
  const targetDir = path.join(backupDir, folderName);

  try {
    fs.mkdirSync(targetDir, { recursive: true });

    const databases = [];
    let totalDocs = 0;

    for (const [name, db] of Object.entries(allDatabases)) {
      try {
        const result = await db.allDocs({
          include_docs: true,
          attachments: true,
          binary: false,
        });
        const docs = result.rows
          .filter((row) => row.doc && !row.id.startsWith("_design/"))
          .map((row) => row.doc);

        fs.writeFileSync(
          path.join(targetDir, `${name}.json`),
          JSON.stringify({ database: name, docs }, null, 2),
          "utf8"
        );

        databases.push({ name, count: docs.length });
        totalDocs += docs.length;
      } catch (dbErr) {
        logError(`BACKUP: failed to dump "${name}": ${dbErr.message}`);
        databases.push({ name, count: 0, error: dbErr.message });
      }
    }

    const manifest = {
      createdAt: startedAt.toISOString(),
      trigger,
      appVersion: process.env.npm_package_version || null,
      totalDocs,
      databases,
    };
    fs.writeFileSync(
      path.join(targetDir, "manifest.json"),
      JSON.stringify(manifest, null, 2),
      "utf8"
    );

    // Record completion time and prune old backups.
    const state = readState();
    state.lastBackupAt = startedAt.toISOString();
    state.lastTrigger = trigger;
    writeState(state);
    pruneOldBackups();

    logInfo(
      `BACKUP: completed (${trigger}) -> ${targetDir} (${totalDocs} docs)`
    );

    return {
      folder: folderName,
      path: targetDir,
      createdAt: startedAt.toISOString(),
      totalDocs,
      databases,
    };
  } catch (err) {
    logError(`BACKUP: run failed: ${err.message}`);
    // Best-effort cleanup of a half-written folder.
    try {
      fs.rmSync(targetDir, { recursive: true, force: true });
    } catch (_) {}
    throw err;
  } finally {
    isRunning = false;
  }
}

/**
 * Read the chosen backup frequency from the Settings database.
 * Backup is a machine-level concern, so we use the first settings doc that
 * defines one (a single-pharmacy install has exactly one).
 */
async function getFrequencyFromSettings() {
  try {
    const result = await dbSettings.allDocs({ include_docs: true });
    for (const row of result.rows) {
      if (row.id.startsWith("_design/")) continue;
      const freq = row.doc?.backupFrequency;
      if (freq) return normalizeFrequency(freq);
    }
  } catch (err) {
    logWarning(`BACKUP: could not read frequency from settings: ${err.message}`);
  }
  return "off";
}

/**
 * List existing backups, newest first.
 */
function listBackups() {
  try {
    const dir = getBackupDir();
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith("pharmacy-backup-"))
      .map((d) => {
        const folderPath = path.join(dir, d.name);
        let manifest = null;
        try {
          manifest = JSON.parse(
            fs.readFileSync(path.join(folderPath, "manifest.json"), "utf8")
          );
        } catch (_) {}
        return {
          folder: d.name,
          path: folderPath,
          createdAt: manifest?.createdAt || null,
          totalDocs: manifest?.totalDocs ?? null,
          trigger: manifest?.trigger || null,
        };
      })
      .sort((a, b) => (a.folder < b.folder ? 1 : -1));
  } catch (err) {
    logWarning(`BACKUP: list failed: ${err.message}`);
    return [];
  }
}

/**
 * Status summary for the UI.
 */
async function getStatus() {
  const state = readState();
  const frequency = await getFrequencyFromSettings();
  const backups = listBackups();
  return {
    frequency,
    directory: getBackupDir(),
    lastBackupAt: state.lastBackupAt || null,
    due: isBackupDue(frequency, state.lastBackupAt),
    totalBackups: backups.length,
    backups: backups.slice(0, 10),
  };
}

/**
 * Check whether an automatic backup is due and run it if so.
 */
async function checkAndRun() {
  try {
    if (isRunning) return;
    const frequency = await getFrequencyFromSettings();
    if (frequency === "off") return;

    const state = readState();
    if (isBackupDue(frequency, state.lastBackupAt)) {
      logInfo(`BACKUP: ${frequency} backup is due, running automatically.`);
      await runBackup("auto");
    }
  } catch (err) {
    logError(`BACKUP: scheduled check failed: ${err.message}`);
  }
}

/**
 * Start the periodic scheduler. Safe to call once at server startup.
 */
function startScheduler() {
  if (schedulerTimer) return; // already started
  // First check shortly after startup (let the server settle), then on interval.
  setTimeout(checkAndRun, 60 * 1000);
  schedulerTimer = setInterval(checkAndRun, CHECK_INTERVAL_MS);
  if (typeof schedulerTimer.unref === "function") schedulerTimer.unref();
  logInfo("BACKUP: scheduler started");
}

function stopScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = {
  runBackup,
  getStatus,
  listBackups,
  getBackupDir,
  isBackupDue,
  normalizeFrequency,
  getFrequencyFromSettings,
  checkAndRun,
  startScheduler,
  stopScheduler,
  VALID_FREQUENCIES,
};
