
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

const SITE_URL = 'https://fortnite-ultimate-tweaks.higgsfield.app';

ipcMain.handle('windows:getStatus', () => {
  return {
    connected: true,
    platform: process.platform,
    version: process.getSystemVersion()
  };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 650,
    title: 'Fortnite Ultimate Tweaks',
    autoHideMenuBar: true,
    backgroundColor: '#0b0d12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadURL(SITE_URL);
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

