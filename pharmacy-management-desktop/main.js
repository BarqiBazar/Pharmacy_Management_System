const setupEvents = require("./installers/setupEvents");
if (setupEvents.handleSquirrelEvent()) {
  return;
}

const { app, BrowserWindow, screen, ipcMain, dialog, Menu, safeStorage } = require("electron");
const path = require("path");
const url = require("url");
const fs = require("fs");
const os = require("os");
const http = require("http");
const net = require("net");
const { logInfo, logError, getLogPath } = require("./logger");

// -------------------------------
// App-scoped state
// -------------------------------
let store;
let mainWindow;

// -------------------------------
// Paths (kept from your original)
// -------------------------------
let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system-desktop", "desktop");
} else {
  appDataPath = path.join(os.homedir(), ".pharmacy-management-system-desktop", "desktop");
}
const serverUrlFile = path.join(appDataPath, "serverUrl.json"); // kept for compatibility

// -------------------------------
// Electron-Store helpers
// -------------------------------
async function ensureStore() {
  if (!store) {
    await loadStore();
  }
}

async function loadStore() {
  try {
    const { default: Store } = await import("electron-store");
    store = new Store();
    logInfo("electron-store initialized");
  } catch (error) {
    logError(`Error loading electron-store: ${error.message}`);
    throw error;
  }
}

function saveServerUrl(serverIp) {
  try {
    if (!store) {
      logError("Error saving server URL: store is not initialized");
      return;
    }
    const normalized =
      typeof serverIp === "string" ? serverIp.trim().replace(/\/+$/g, "") : "";
    if (!normalized) {
      logInfo("saveServerUrl called with empty/undefined value; ignoring.");
      return;
    }
    store.set("serverUrl", normalized);
    logInfo(`Server URL saved: ${normalized}`);
  } catch (error) {
    logError(`Error saving server URL: ${error.message}`);
  }
}

function getServerUrl() {
  try {
    if (!store) {
      logError("Error retrieving server URL: store is not initialized");
      return "";
    }
    const serverUrl = store.get("serverUrl", "");
    logInfo(`Retrieved Server URL: ${serverUrl}`);
    return serverUrl;
  } catch (error) {
    logError(`Error retrieving server URL: ${error.message}`);
    return "";
  }
}

function saveUserData(userData) {
  try {
    if (!store) throw new Error("Store is not initialized");
    store.set("userData", userData || null);
    logInfo("User data saved");
  } catch (e) {
    logError(`saveUserData failed: ${e.message}`);
  }
}

function getUserData() {
  try {
    if (!store) throw new Error("Store is not initialized");
    const userData = store.get("userData", null);
    if (!userData) logInfo("No user data found");
    return userData;
  } catch (e) {
    logError(`getUserData failed: ${e.message}`);
    return null;
  }
}

function deleteUserData() {
  try {
    if (!store) throw new Error("Store is not initialized");
    store.delete("userData");
    logInfo("User data deleted");
  } catch (e) {
    logError(`deleteUserData failed: ${e.message}`);
  }
}

function saveClientSettings(clientSettings) {
  try {
    if (!store) throw new Error("Store is not initialized");
    store.set("clientSettings", clientSettings || null);
    logInfo("Client settings saved");
  } catch (e) {
    logError(`saveClientSettings failed: ${e.message}`);
  }
}

function getClientSettings() {
  try {
    if (!store) throw new Error("Store is not initialized");
    const s = store.get("clientSettings", null);
    if (!s) logInfo("No Client Settings Found...");
    return s;
  } catch (e) {
    logError(`getClientSettings failed: ${e.message}`);
    return null;
  }
}

// -------------------------------
function createCustomMenu() {
  const menuTemplate = [
    {
      label: "Support",
      submenu: [
        { label: "Check for Updates", click: () => logInfo("Todo - Implement Check for updates") },
        { label: "Report an Issue", click: () => logInfo("Todo - Implement Reporting") },
        {
          label: "Toggle Developer Tools",
          accelerator: "Ctrl+Shift+I",
          click: (_menuItem, focusedWindow) => focusedWindow && focusedWindow.webContents.toggleDevTools(),
        },
      ],
    },
  ];
  const customMenu = Menu.buildFromTemplate(menuTemplate);
  Menu.setApplicationMenu(customMenu);
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width,
    height,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
      devTools: true,
    },
    autoHideMenuBar: false,
    frame: true,
    fullscreen: false,
    resizable: true,
    maximizable: true,
    minimizable: true,
    icon: path.join(__dirname, "assets", "icon.ico"),
  });

  // Security hardening for navigation/popups
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (e, targetUrl) => {
    const isFile = targetUrl.startsWith("file://");
    if (!isFile) e.preventDefault();
  });

  // Initially load the loading screen
  mainWindow.loadFile("loading.html");

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

async function switchToMainContent() {
  const indexPath = path.join(__dirname, "interface", "dist", "index.html");
  if (!fs.existsSync(indexPath)) {
    const msg = `Index file not found at ${indexPath}`;
    logError(msg);
    throw new Error(msg);
  }
  await mainWindow.loadFile(indexPath);
}

// -------------------------------
function showErrorDialog(message) {
  dialog.showErrorBox("Error", message);
}

// -------------------------------
// Single instance lock (safer)
// -------------------------------
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// -------------------------------
// Backend bootstrap (auto-start)
// -------------------------------
const SERVER_PORT = process.env.PORT || 8200; // Electron side default
const SERVER_BASE = `http://localhost:${SERVER_PORT}`;
const HEALTH_PATHS = ["/health", "/api/health", "/"]; // optional, informational

function resolveServerEntry() {
  const devCandidates = [
    path.join(__dirname, "server", "index.js"),
    path.join(__dirname, "server", "server.js"),
    path.join(__dirname, "server", "app.js"),
  ];
  const prodRoot = path.join(process.resourcesPath || "", "app", "server");
  const prodCandidates = [
    path.join(prodRoot, "index.js"),
    path.join(prodRoot, "server.js"),
    path.join(prodRoot, "app.js"),
  ];

  for (const p of devCandidates) if (fs.existsSync(p)) return { entry: p, mode: "dev" };
  for (const p of prodCandidates) if (fs.existsSync(p)) return { entry: p, mode: "prod" };
  return { entry: null, mode: null };
}

// Treat any HTTP response as reachable (headers received)
function httpGet(targetUrl, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const req = http.get(targetUrl, (res) => {
      if (res.statusCode >= 100 && res.statusCode < 600) {
        res.resume();
        resolve(true);
      } else {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
      }
    });
    req.on("error", reject);
    req.setTimeout(timeout, () => {
      req.destroy(new Error("timeout"));
    });
  });
}

// Primary readiness: TCP port reachable?
function isPortReachable(port, host = "127.0.0.1", timeout = 1200) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    const onFail = () => {
      try { socket.destroy(); } catch { }
      resolve(false);
    };
    socket.setTimeout(timeout);
    socket.once("error", onFail);
    socket.once("timeout", onFail);
    socket.connect(port, host, () => {
      try { socket.end(); } catch { }
      resolve(true);
    });
  });
}

async function isServerUp() {
  // Primary: TCP port is open?
  const reachable = await isPortReachable(Number(SERVER_PORT), "127.0.0.1", 1200);
  if (reachable) return true;

  // Optional HTTP probe
  for (const hp of HEALTH_PATHS) {
    try {
      const ok = await httpGet(`${SERVER_BASE}${hp}`, 1200);
      if (ok) return true;
    } catch {
      /* try next */
    }
  }
  return false;
}

/**
 * Start backend by requiring the entry module and invoking its exported starter.
 * Your server/index.js exports: { startServer, stopServer } — so we call startServer().
 * Works in both dev & packaged modes.
 */
async function startBackend() {
  const { entry, mode } = resolveServerEntry();
  if (!entry) {
    const msg = "Server entry file not found in ./server or resources/app/server";
    logError(msg);
    throw new Error(msg);
  }

  logInfo(`[Backend] Requiring ${entry} (mode=${mode})`);
  // Make sure the server binds to the port Electron expects
  process.env.PORT = String(SERVER_PORT);

  try {
    const mod = require(entry);

    if (mod && typeof mod.startServer === "function") {
      logInfo("[Backend] Calling startServer()");
      await mod.startServer();
      logInfo(`[Backend] startServer() resolved, listening should begin on ${SERVER_BASE}`);
      return;
    }

    if (typeof mod === "function") {
      logInfo("[Backend] Entry module is a function, invoking it()");
      mod();
      return;
    }

    if (mod && typeof mod.start === "function") {
      logInfo("[Backend] Calling exported start()");
      await mod.start();
      return;
    }

    if (mod && typeof mod.listen === "function") {
      logInfo("[Backend] Calling exported listen()");
      mod.listen(SERVER_PORT, () => logInfo(`[Backend] listening on ${SERVER_BASE}`));
      return;
    }

    // If we get here, we didn't find a usable starter
    const msg = "Server module did not export startServer()/start()/listen() or a callable function.";
    logError(msg);
    throw new Error(msg);
  } catch (err) {
    logError(`Failed to load backend: ${err.message}`);
    throw err;
  }
}

async function waitForServerReady({ tries = 80, interval = 500 } = {}) { // ~40s
  for (let i = 0; i < tries; i++) {
    if (await isServerUp()) return true;
    await new Promise((r) => setTimeout(r, interval));
  }
  return false;
}

// -------------------------------
// App lifecycle
// -------------------------------
app.whenReady().then(async () => {
  createWindow();

  try {
    await loadStore();
    // createCustomMenu();

    // Ensure backend is up (auto-start if needed)
    if (!(await isServerUp())) {
      await startBackend();
      const up = await waitForServerReady({ tries: 80, interval: 500 }); // ~40s
      if (!up) {
        const msg = `Backend did not start on ${SERVER_BASE}.
• Is another process using port ${SERVER_PORT}?
• Did the server crash on startup (see logs)?
• If your API binds to a different port, set PORT before launch.`;
        logError(msg);
        showErrorDialog(msg);
        app.quit();
        return;
      }
    } else {
      logInfo(`[Backend] detected running at ${SERVER_BASE}`);
    }

    await switchToMainContent();
  } catch (error) {
    logError(`Error during app initialization: ${error.message}`);
    if (error?.stack) logError(error.stack);
    showErrorDialog(`Failed to initialize app: ${error.message}`);
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

// -------------------------------
// IPC handlers
// -------------------------------
ipcMain.handle("save-client-settings", async (_evt, clientSettings) => {
  try {
    await ensureStore();
    saveClientSettings(clientSettings);
    return { success: true };
  } catch (error) {
    logError(`Error saving client settings: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-client-settings", async () => {
  try {
    await ensureStore();
    return getClientSettings();
  } catch (error) {
    logError(`Error Getting Client Settings: ${error.message}`);
  }
  return null;
});

ipcMain.handle("save-user-data", async (_evt, userData) => {
  try {
    await ensureStore();
    saveUserData(userData);
    return { success: true };
  } catch (error) {
    logError(`Error saving user data: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-user-data", async () => {
  try {
    await ensureStore();
    return getUserData();
  } catch (error) {
    logError(`Error getting user data: ${error.message}`);
    return null;
  }
});

ipcMain.handle("delete-user-data", async () => {
  try {
    await ensureStore();
    deleteUserData();
    return { success: true };
  } catch (error) {
    logError(`Error deleting user data: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("save-server-url", async (_event, serverIp) => {
  try {
    await ensureStore();
    saveServerUrl(serverIp);
    return { success: true };
  } catch (error) {
    logError(`Error saving server url: ${error.message}`);
    return { success: false, error: error.message };
  }
});

ipcMain.handle("get-server-url", async () => {
  try {
    await ensureStore();
    return getServerUrl();
  } catch (error) {
    logError(`Error getting server url: ${error.message}`);
    return "";
  }
});

// Remember the last login (email/username + password) so, after a session ends, the login form is
// already filled. The password is encrypted with the OS keychain (safeStorage); if encryption is not
// available only the login name is kept.
ipcMain.handle("save-login-hint", async (_evt, kind, hint) => {
  try {
    await ensureStore();
    const login = String(hint?.login || "");
    let pw = "";
    if (hint?.password && safeStorage.isEncryptionAvailable()) {
      pw = safeStorage.encryptString(String(hint.password)).toString("base64");
    }
    store.set(`loginHint_${kind === "staff" ? "staff" : "admin"}`, { login, pw });
    return { success: true, passwordSaved: !!pw };
  } catch (error) {
    logError(`Error saving login hint: ${error.message}`);
    return { success: false };
  }
});

ipcMain.handle("get-login-hint", async (_evt, kind) => {
  try {
    await ensureStore();
    const saved = store.get(`loginHint_${kind === "staff" ? "staff" : "admin"}`, null);
    if (!saved) return null;
    let password = "";
    if (saved.pw && safeStorage.isEncryptionAvailable()) {
      password = safeStorage.decryptString(Buffer.from(saved.pw, "base64"));
    }
    return { login: saved.login || "", password };
  } catch (error) {
    logError(`Error reading login hint: ${error.message}`);
    return null;
  }
});

ipcMain.handle("get-log-path", () => {
  try {
    return typeof getLogPath === "function" ? getLogPath() : null;
  } catch (e) {
    logError(`Error getting log path: ${e.message}`);
    return null;
  }
});

// -------------------------------
// Global error handling
// -------------------------------
process.on("uncaughtException", (error) => {
  logError("Uncaught Exception:");
  if (error?.stack) logError(error.stack);
  showErrorDialog(`An unexpected error occurred: ${error.message}`);
  app.quit();
});

process.on("unhandledRejection", (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  logError(`Unhandled Rejection: ${msg}`);
});
