const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    saveUserData: (userData) => {
        return ipcRenderer.invoke('save-user-data', userData);
    },
    getUserData: () => {
        return ipcRenderer.invoke('get-user-data');
    },
    deleteUserData: () => {
        return ipcRenderer.invoke('delete-user-data');
    },
    saveClientSettings: (clientSettings) => {
        return ipcRenderer.invoke('save-client-settings', clientSettings);
    },
    getClientSettings: () => {
        return ipcRenderer.invoke('get-client-settings');
    },
    saveServerUrl: (serverIp) => ipcRenderer.invoke("save-server-url", serverIp),
    getServerUrl: () => ipcRenderer.invoke("get-server-url"),
    saveLoginHint: (kind, hint) => ipcRenderer.invoke("save-login-hint", kind, hint),
    getLoginHint: (kind) => ipcRenderer.invoke("get-login-hint", kind),
});
