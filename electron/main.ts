import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import path from 'node:path';
import { buildMenuTemplate } from './menu';
import { installSecurityGuards } from './security';
import { initDatabase, closeDatabase } from './db';
import { createSchema } from './schema';
import { registerAllIpcHandlers } from './ipc';

let mainWindow: BrowserWindow | null = null;
let splashWindow: BrowserWindow | null = null;

const isDev = process.env.NODE_ENV === 'development';
const VITE_DEV_URL = 'http://localhost:5173';

// Keep the splash visible just long enough to read as an intentional launch
// screen instead of a flicker (well under the 2-second target).
const MIN_SPLASH_MS = 1200;

let launchStartedAt = 0;

type WindowKind = 'splash' | 'main';

function loadRenderer(win: BrowserWindow, kind: WindowKind): void {
  const query: Record<string, string> = { window: kind };
  if (kind === 'splash') {
    query.version = app.getVersion();
  }

  if (isDev) {
    const search = new URLSearchParams(query).toString();
    win.loadURL(`${VITE_DEV_URL}/?${search}`).catch((err) => {
      console.error(`Failed to load Vite dev server (${kind} window):`, err);
    });
  } else {
    win
      .loadFile(path.join(__dirname, '../../dist/index.html'), { query })
      .catch((err) => {
        console.error(`Failed to load renderer (${kind} window):`, err);
      });
  }
}

function createSplashWindow(): void {
  splashWindow = new BrowserWindow({
    width: 460,
    height: 300,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: '#0f172a',
    show: false,
    webPreferences: {
      // The splash needs no IPC, so it gets no preload script.
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // The splash window never shows a menu bar
  splashWindow.setMenu(null);

  splashWindow.once('ready-to-show', () => {
    const splash = splashWindow;
    if (!splash) return;
    splash.center();
    splash.show();
  });

  loadRenderer(splashWindow, 'splash');

  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false, // revealed once the page is ready and the splash has had its moment
    backgroundColor: '#f8fafc',
    frame: false, // custom title bar: tabs + window controls at the top
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const revealMainWindow = () => {
    const win = mainWindow;
    if (!win || win.isDestroyed()) return;

    const waitMs = Math.max(0, MIN_SPLASH_MS - (Date.now() - launchStartedAt));
    setTimeout(() => {
      if (splashWindow && !splashWindow.isDestroyed()) {
        splashWindow.close();
      }
      if (!win.isDestroyed()) {
        win.show();
        win.focus();
      }
    }, waitMs);
  };

  mainWindow.once('ready-to-show', revealMainWindow);
  loadRenderer(mainWindow, 'main');

  // DevTools are never opened automatically. Use View -> Toggle Developer Tools
  // (Ctrl+Shift+I) when you need them.

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  // Guards must be in place before any window or page is created
  installSecurityGuards(isDev, VITE_DEV_URL);

  // Initialize the local SQLite database and create the schema
  const dbPath = path.join(app.getPath('userData'), 'class-presenter.sqlite');
  const db = initDatabase(dbPath);
  createSchema();

  // Register all IPC handlers (delegates to domain repositories via SQLite adapters)
  registerAllIpcHandlers(db);

  // Window control IPC handlers (custom title bar / frameless window)
  ipcMain.handle('window:minimize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.minimize();
  });

  ipcMain.handle('window:maximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.maximize();
  });

  ipcMain.handle('window:unmaximize', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.unmaximize();
  });

  ipcMain.handle('window:is-maximized', () => {
    const win = BrowserWindow.getFocusedWindow();
    return win ? win.isMaximized() : false;
  });

  ipcMain.handle('window:close', () => {
    const win = BrowserWindow.getFocusedWindow();
    if (win) win.close();
  });

  launchStartedAt = Date.now();

  // Menu bar: hidden by default, shown on Alt key (Windows/Linux only)
  if (process.platform !== 'darwin') {
    let menuVisible = false;
    const buildMenu = () => Menu.buildFromTemplate(buildMenuTemplate(isDev));

    const showMenu = () => {
      if (!menuVisible) {
        Menu.setApplicationMenu(buildMenu());
        menuVisible = true;
      }
    };

    const hideMenu = () => {
      if (menuVisible) {
        Menu.setApplicationMenu(null);
        menuVisible = false;
      }
    };

    // Hide menu globally before any window is created
    hideMenu();

    // Attach Alt key listener to every new window
    app.on('browser-window-created', (_event, window) => {
      window.webContents.on('before-input-event', (_event, input) => {
        if (input.type === 'keyDown' && input.key === 'Alt') {
          showMenu();
        } else if (input.type === 'keyUp' && input.key === 'Alt') {
          hideMenu();
        }
      });
    });
  }

  createSplashWindow();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  closeDatabase();
});

app.on('window-all-closed', () => {
  // On macOS, apps stay open until user quits explicitly
  // On Windows/Linux, quit when all windows are closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
