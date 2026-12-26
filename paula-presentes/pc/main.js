const { app, BrowserWindow, shell } = require('electron');
const path = require('path');
if (!app.requestSingleInstanceLock()) app.quit();
let j;
app.on('second-instance', () => { if (j) { if (j.isMinimized()) j.restore(); j.focus(); } });
app.whenReady().then(() => {
  j = new BrowserWindow({ width: 1280, height: 860, minWidth: 380, minHeight: 500, autoHideMenuBar: true, icon: path.join(__dirname, 'icone.png'), webPreferences: { backgroundThrottling: false } });
  j.removeMenu();
  j.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  j.webContents.on('will-navigate', e => e.preventDefault());
  j.loadFile(path.join(__dirname, 'web', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
