const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  setTheme: (mode) => ipcRenderer.invoke('set-theme', mode)
});
