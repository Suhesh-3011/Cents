const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

app.setName('Cents');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.cents.expensetracker');
}

let mainWindow = null;

function getDataFilePath() {
  const userDataDir = app.getPath('userData');
  fs.mkdirSync(userDataDir, { recursive: true });
  const centsFile = path.join(userDataDir, 'cents-ledger-v1.json');

  // Seamless one-time migration from earlier Folio data if present
  if (!fs.existsSync(centsFile)) {
    const appDataRoot = app.getPath('appData');
    const legacyFile = path.join(appDataRoot, 'Folio', 'folio-ledger-v1.json');
    if (fs.existsSync(legacyFile)) {
      try {
        fs.copyFileSync(legacyFile, centsFile);
      } catch {
        // ignore migration error
      }
    }
  }
  return centsFile;
}

function readLedgerDisk() {
  const filePath = getDataFilePath();
  if (!fs.existsSync(filePath)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed reading ledger file:', err);
    return null;
  }
}

function writeLedgerDisk(payload) {
  const filePath = getDataFilePath();
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
  return { ok: true, path: filePath };
}

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'assets', 'icon.ico'),
    path.join(__dirname, '..', 'assets', 'icon.png'),
    path.join(__dirname, '..', 'dist', 'icon.png'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return undefined;
}

function createWindow() {
  const iconPath = resolveIconPath();
  const isMobileSmoke = Boolean(process.env.CENTS_MOBILE_SCREENSHOT);
  mainWindow = new BrowserWindow({
    width: isMobileSmoke ? 360 : 1380,
    height: isMobileSmoke ? 806 : 880,
    minWidth: isMobileSmoke ? 320 : 1060,
    minHeight: isMobileSmoke ? 600 : 700,
    title: 'Cents',
    icon: iconPath,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#F4F1EA',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.CENTS_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    const smokeOut =
      process.env.FOLIO_SMOKE_SCREENSHOT ||
      process.env.CENTS_SMOKE_SCREENSHOT ||
      process.env.CENTS_MOBILE_SCREENSHOT;
    if (smokeOut) {
      mainWindow.showInactive();
      setTimeout(async () => {
        try {
          const img = await mainWindow.webContents.capturePage();
          fs.writeFileSync(smokeOut, img.toPNG());
        } catch (err) {
          console.error('Smoke capture failed:', err);
        } finally {
          app.quit();
        }
      }, 1600);
      return;
    }
    mainWindow.show();
  });

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('folio:window-maximized', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('folio:window-maximized', false);
    }
  });
}

ipcMain.handle('folio:load-data', () => {
  return {
    data: readLedgerDisk(),
    storagePath: getDataFilePath(),
  };
});

ipcMain.handle('folio:save-data', (_event, payload) => {
  return writeLedgerDisk(payload);
});

ipcMain.handle('folio:export-json', async (_event, payload) => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Cents Ledger Backup',
    defaultPath: `cents-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  fs.writeFileSync(result.filePath, JSON.stringify(payload, null, 2), 'utf8');
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('folio:import-json', async () => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Cents Ledger Backup',
    properties: ['openFile'],
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }
  try {
    const raw = fs.readFileSync(result.filePaths[0], 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.accounts) || !Array.isArray(parsed.categories)) {
      return { canceled: false, error: 'Invalid Cents JSON backup file.' };
    }
    return { canceled: false, data: parsed };
  } catch (err) {
    return { canceled: false, error: String(err) };
  }
});

ipcMain.handle('folio:export-csv', async (_event, csvContent) => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Cents Transactions CSV',
    defaultPath: `cents-transactions-${new Date().toISOString().slice(0, 10)}.csv`,
    filters: [{ name: 'CSV Spreadsheet', extensions: ['csv'] }],
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  fs.writeFileSync(result.filePath, csvContent, 'utf8');
  return { canceled: false, filePath: result.filePath };
});

ipcMain.handle('folio:reveal-storage', () => {
  const filePath = getDataFilePath();
  if (fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
  } else {
    shell.openPath(path.dirname(filePath));
  }
  return { ok: true };
});

ipcMain.handle('folio:window-control', (_event, action) => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  if (action === 'minimize') {
    mainWindow.minimize();
  } else if (action === 'maximize') {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  } else if (action === 'close') {
    mainWindow.close();
  }
  return mainWindow.isDestroyed() ? false : mainWindow.isMaximized();
});

ipcMain.handle('folio:is-maximized', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false;
  return mainWindow.isMaximized();
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setBackgroundColor('#F4F1EA');
      mainWindow.webContents.reloadIgnoringCache();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
