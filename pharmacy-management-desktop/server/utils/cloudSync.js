/**
 * @module Utils/CloudSync
 * @description Optional two-way sync of the local databases with a CouchDB server.
 * The server details come only from the Settings page and are kept in a local
 * file (never in a synced database, never returned with the password).
 */

const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const PouchDB = require("pouchdb");
const { logInfo, logError } = require("./logger");

// CouchDB does not allow capital letters in database names.
// Use a CouchDB server (or instance) that only this pharmacy uses: the names are not prefixed.
const remoteName = (localName) => localName.toLowerCase();

let databases = {};
let configPath = null;
let handles = [];
let states = {};

const fail = (message, status = 400) => Object.assign(new Error(message), { status });

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath, "utf8"));
  } catch (err) {
    if (err.code !== "ENOENT") logError(`CLOUD SYNC: cannot read settings: ${err.message}`);
    return {};
  }
}

function writeConfig(config) {
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
  fs.chmodSync(configPath, 0o600);
}

const isConfigured = (c) => !!(c.url && c.username && c.password);

function assertUnlocked(config) {
  if (config.lockHash) throw fail("Cloud Sync settings are locked.", 423);
}

/** Cleans up form input. A blank password reuses the saved one for the same server and user. */
function resolveDetails(input = {}) {
  let parsed;
  try {
    parsed = new URL(String(input.url || "").trim());
  } catch {
    throw fail("Enter a valid server URL, for example https://your-server:5984");
  }
  if (!/^https?:$/.test(parsed.protocol)) throw fail("The server URL must start with http:// or https://");

  // A full link with the login inside it is accepted too.
  const username = String(input.username || "").trim() || decodeURIComponent(parsed.username);
  let password = String(input.password || "") || decodeURIComponent(parsed.password);
  // The admin page address (.../_utils/) is accepted as well.
  const url = `${parsed.origin}${parsed.pathname}`.replace(/\/_utils(\/.*)?$/, "").replace(/\/+$/, "");

  const saved = readConfig();
  if (!password && saved.url === url && saved.username === username) password = saved.password;
  if (!username || !password) throw fail("Enter the username and password.");
  return { url, username, password };
}

/**
 * Checks the login and that every database can be used. Changes nothing on the server.
 * A server admin may be missing databases (sync creates them). Any other user needs
 * all of them to exist already, with access granted.
 */
async function checkConnection({ url, username, password }) {
  const headers = { Authorization: "Basic " + Buffer.from(`${username}:${password}`).toString("base64") };
  const get = async (suffix) => {
    try {
      return await fetch(url + suffix, { headers, signal: AbortSignal.timeout(15000) });
    } catch {
      throw fail("Cannot reach the server. Check the URL and the internet connection.");
    }
  };

  const session = await get("/_session");
  if (session.status === 401) throw fail("Wrong username or password.");
  const body = await session.json().catch(() => null);
  if (!session.ok || !body?.userCtx) throw fail("This address is not a CouchDB server.");
  const isServerAdmin = body.userCtx.roles.includes("_admin");

  const names = Object.keys(databases).map(remoteName);
  const codes = await Promise.all(names.map(async (name) => (await get(`/${name}`)).status));
  const list = (test) => names.filter((_, i) => test(codes[i])).join(", ");

  const denied = list((code) => code === 401 || code === 403);
  if (denied) throw fail(`This user has no access to: ${denied}`);
  const missing = list((code) => code === 404);
  if (missing && !isServerAdmin) throw fail(`These databases are missing on the server: ${missing}`);
  const broken = list((code) => code !== 200 && code !== 404);
  if (broken) throw fail(`The server returned an error for: ${broken}`);
}

function stop() {
  handles.forEach((handle) => handle.cancel());
  handles = [];
  states = {};
}

function start() {
  stop();
  const config = readConfig();
  if (!isConfigured(config)) return;

  const auth = { username: config.username, password: config.password };
  for (const [name, localDB] of Object.entries(databases)) {
    const remote = new PouchDB(`${config.url}/${remoteName(name)}`, { auth });
    const failed = (err) => {
      states[name] = "error";
      logError(`CLOUD SYNC ${name}: ${err?.message || err?.reason || err}`);
    };
    states[name] = "syncing";
    handles.push(
      localDB
        .sync(remote, { live: true, retry: true })
        .on("active", () => (states[name] = "syncing"))
        .on("paused", (err) => (err ? failed(err) : (states[name] = "synced")))
        .on("denied", failed)
        .on("error", failed)
    );
  }
  logInfo("CLOUD SYNC: started");
}

async function getStatus() {
  const config = readConfig();
  const status = { configured: isConfigured(config), locked: !!config.lockHash, state: "off" };
  // A locked section shows the status only.
  if (!status.locked) {
    status.url = config.url || "";
    status.username = config.username || "";
  }
  if (!status.configured) return status;

  // Sync can look idle while the server is unreachable, so ask the server too.
  try {
    await new PouchDB(`${config.url}/${remoteName("settings")}`, {
      auth: { username: config.username, password: config.password },
      skip_setup: true,
    }).info().then((info) => {
      if (info.error) throw new Error(info.reason || info.error);
    });
  } catch {
    return { ...status, state: "error" };
  }

  const values = Object.values(states);
  status.state = values.includes("error") ? "error" : values.includes("syncing") ? "syncing" : "synced";
  return status;
}

async function testConnection(input) {
  assertUnlocked(readConfig());
  await checkConnection(resolveDetails(input));
}

/** Tests, backs up local data before the first connection, saves and starts syncing. */
async function save(input, backup) {
  const config = readConfig();
  assertUnlocked(config);
  const details = resolveDetails(input);
  await checkConnection(details);
  if (!isConfigured(config)) await backup();
  writeConfig({ ...config, ...details });
  start();
}

async function lock(lockPassword) {
  const config = readConfig();
  assertUnlocked(config);
  if (!isConfigured(config)) throw fail("Save the server details before locking.");
  if (typeof lockPassword !== "string" || lockPassword.length < 6) {
    throw fail("The lock password must be at least 6 characters.");
  }
  writeConfig({ ...config, lockHash: await bcrypt.hash(lockPassword, 10) });
}

async function unlock(lockPassword) {
  const config = readConfig();
  if (!config.lockHash) return;
  if (!(await bcrypt.compare(String(lockPassword || ""), config.lockHash))) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slows down guessing
    throw fail("Wrong lock password.", 403);
  }
  delete config.lockHash;
  writeConfig(config);
}

/** Called once by db/config.js with every local database. */
function init(localDatabases, dataDir) {
  databases = localDatabases;
  configPath = path.join(dataDir, "cloud-sync.json");
  start();
}

module.exports = { init, getStatus, testConnection, save, lock, unlock };
