const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('windowsAPI', {
  getStatus: () => ipcRenderer.invoke('windows:getStatus'),
  getTweakStates: () => ipcRenderer.invoke('windows:getTweakStates'),
  inspectTweaks: (ids) => ipcRenderer.invoke('windows:inspectTweaks', ids),
  applyTweaks: (ids) => ipcRenderer.invoke('windows:applyTweaks', ids),
  restoreTweaks: (ids) => ipcRenderer.invoke('windows:restoreTweaks', ids)
});
