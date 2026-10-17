const setupEvents = require("./installers/setupEvents");
if (setupEvents.handleSquirrelEvent()) {
  return;
}

const { app, BrowserWindow, screen, ipcMain, dialog, Menu, safeStorage } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { logInfo, logError, getLogPath } = require("./logger");

// -------------------------------
// App-scoped state
// -------------------------------
let store;
let mainWindow;

// -------------------------------
// Paths
// -------------------------------
let appDataPath;
if (process.platform === "win32") {
  appDataPath = path.join(process.env.APPDATA, "pharmacy-management-system-client", "client");
} else {
  appDataPath = path.join(os.homedir(), ".pharmacy-management-system-client", "client");
}
// (Kept for compatibility if referenced elsewhere; not used here)
const serverUrlFile = path.join(appDataPath, "serverUrl.json");

// -------------------------------
// Electron-Store helpers
// -------------------------------
async function ensureStore() {
  if (!store) await loadStore();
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
    if (!store) throw new Error("Store is not initialized");
    const normalized =
      typeof serverIp === "string" ? serverIp.trim().replace(/\/+$/g, "") : "";
    if (!normalized) {
      logInfo("saveServerUrl called with empty/undefined value; ignoring.");
      return;
    }
    console.log("Saving Server URL:", normalized);

    store.set("serverUrl", normalized);
    // Force sync and verify
    const verify = store.get("serverUrl", "");
    if (verify !== normalized) {
      console.log("Verification mismatch:", verify, "vs", normalized);
      logError("Server URL verification mismatch after saving.");
    } else {
      logInfo(`Server URL saved and verified: ${normalized}`);
    }
  } catch (error) {
    logError(`Error saving server URL: ${error.message}`);
  }
}

function getServerUrl() {
  try {
    if (!store) throw new Error("Store is not initialized");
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
    store.set("userData", userData || null); // store object directly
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
// Menu (optional)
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

// -------------------------------
// Window
// -------------------------------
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
// Dialog helper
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
// App lifecycle
// -------------------------------
app.whenReady().then(async () => {
  createWindow();

  try {
    await loadStore();
    // createCustomMenu();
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
    return null;
  }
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
    // Return confirmation for front-end
    const confirmed = getServerUrl();
    return { success: true, saved: confirmed };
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
