
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('windowsAPI', {
  getStatus: () => ipcRenderer.invoke('windows:getStatus')
});

