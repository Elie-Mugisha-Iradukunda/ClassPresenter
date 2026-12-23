import { app, BrowserWindow, ipcMain } from 'electron';
import path from 'node:path';
import { installAppMenu } from './menu';
import { installSecurityGuards } from './security';
import { initDatabase, closeDatabase, getDatabase } from './db';
import { createSchema } from './schema';
import { atomic } from './atomic';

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
      .loadFile(path.join(__dirname, '../dist/index.html'), { query })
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
  installAppMenu(isDev);

  // Initialize the local SQLite database and create the schema
  const dbPath = path.join(app.getPath('userData'), 'class-presenter.sqlite');
  initDatabase(dbPath);
  createSchema();

  // IPC handlers for cohort operations (Feature #3)
  // Renderer process calls these via electronAPI.invoke(channel, ...args)
  ipcMain.handle('cohort:list', async () => {
    const db = getDatabase();
    return db.prepare('SELECT * FROM cohorts ORDER BY name').all();
  });

  ipcMain.handle('cohort:create', async (_event, { id, name, type }) => {
    const db = getDatabase();
    const result = db.prepare(
      'INSERT INTO cohorts (id, name, type) VALUES (?, ?, ?)'
    ).run(id, name, type);
    return { id, name, type, changes: result.changes };
  });

  ipcMain.handle('cohort:get', async (_event, cohortId: string) => {
    const db = getDatabase();
    return db.prepare('SELECT * FROM cohorts WHERE id = ?').get(cohortId);
  });

  // IPC handlers for progress tracking (Feature #3, Step 3.2)
  // Records where a cohort stopped in a deck (P1: lost stopping point)
  ipcMain.handle('progress:record', async (_event, { cohortId, deckId, slideNumber }) => {
    const db = getDatabase();

    return atomic(() => {
      // Check if this is an insert or update for the outbox entry
      const existing = db.prepare(
        'SELECT 1 FROM progress WHERE cohort_id = ? AND deck_id = ?'
      ).get(cohortId, deckId);
      const operation = existing ? 'update' : 'insert';

      // Upsert the stopping point
      db.prepare(
        `INSERT INTO progress (id, cohort_id, deck_id, slide_number, updated_at)
         VALUES (?, ?, ?, ?, datetime('now'))
         ON CONFLICT(cohort_id, deck_id) DO UPDATE SET
           slide_number = excluded.slide_number,
           updated_at = datetime('now')`
      ).run(
        `${cohortId}-${deckId}`,
        cohortId,
        deckId,
        slideNumber
      );

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `progress-${Date.now()}`,
        'progress',
        `${cohortId}-${deckId}`,
        operation,
        JSON.stringify({ cohortId, deckId, slideNumber })
      );
    });
  });

  ipcMain.handle('progress:get', async (_event, { cohortId, deckId }) => {
    const db = getDatabase();
    return db.prepare(
      'SELECT * FROM progress WHERE cohort_id = ? AND deck_id = ?'
    ).get(cohortId, deckId);
  });

  // List all saved stopping points for a cohort (one-click resume source)
  ipcMain.handle('progress:list-by-cohort', async (_event, cohortId: string) => {
    const db = getDatabase();
    return db.prepare(
      'SELECT * FROM progress WHERE cohort_id = ? ORDER BY updated_at DESC'
    ).all(cohortId);
  });

  // IPC handlers for assignment management (Feature #4, Step 4.1)
  // Per-cohort assignments with release/due dates (P2: mixed-up assignments)
  ipcMain.handle('assignment:list', async (_event, cohortId: string) => {
    const db = getDatabase();
    return db.prepare(
      'SELECT * FROM assignments WHERE cohort_id = ? ORDER BY due_date ASC, created_at DESC'
    ).all(cohortId);
  });

  ipcMain.handle('assignment:get', async (_event, { id }) => {
    const db = getDatabase();
    return db.prepare('SELECT * FROM assignments WHERE id = ?').get(id);
  });

  ipcMain.handle('assignment:create', async (_event, assignment) => {
    const db = getDatabase();

    return atomic(() => {
      const result = db.prepare(
        `INSERT INTO assignments (id, cohort_id, title, description, release_date, due_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`
      ).run(
        assignment.id,
        assignment.cohort_id,
        assignment.title,
        assignment.description || null,
        assignment.release_date || null,
        assignment.due_date || null
      );

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `assignment-${Date.now()}`,
        'assignments',
        assignment.id,
        'insert',
        JSON.stringify(assignment)
      );

      return { id: assignment.id, changes: result.changes };
    });
  });

  ipcMain.handle('assignment:update', async (_event, { id, ...updates }) => {
    const db = getDatabase();

    return atomic(() => {
      const setClause = Object.keys(updates)
        .map((key) => `${key} = ?`)
        .join(', ');
      const values = Object.values(updates);

      const result = db.prepare(
        `UPDATE assignments SET ${setClause}, updated_at = datetime('now') WHERE id = ?`
      ).run(...values, id);

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `assignment-${Date.now()}`,
        'assignments',
        id,
        'update',
        JSON.stringify({ id, ...updates })
      );

      return { id, changes: result.changes };
    });
  });

  ipcMain.handle('assignment:delete', async (_event, { id }) => {
    const db = getDatabase();

    return atomic(() => {
      const result = db.prepare('DELETE FROM assignments WHERE id = ?').run(id);

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `assignment-${Date.now()}`,
        'assignments',
        id,
        'delete',
        JSON.stringify({ id })
      );

      return { id, changes: result.changes };
    });
  });

  // IPC handlers for schedule management (Feature #4, Step 4.2)
  // Daily/weekly teaching schedule per cohort
  ipcMain.handle('schedule:list', async (_event, cohortId: string) => {
    const db = getDatabase();
    return db.prepare(
      'SELECT * FROM schedules WHERE cohort_id = ? ORDER BY day_of_week ASC, start_time ASC'
    ).all(cohortId);
  });

  ipcMain.handle('schedule:get', async (_event, { id }) => {
    const db = getDatabase();
    return db.prepare('SELECT * FROM schedules WHERE id = ?').get(id);
  });

  ipcMain.handle('schedule:create', async (_event, schedule) => {
    const db = getDatabase();

    return atomic(() => {
      const result = db.prepare(
        `INSERT INTO schedules (id, cohort_id, day_of_week, start_time, end_time, created_at)
         VALUES (?, ?, ?, ?, ?, datetime('now'))`
      ).run(
        schedule.id,
        schedule.cohort_id,
        schedule.day_of_week,
        schedule.start_time,
        schedule.end_time
      );

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `schedule-${Date.now()}`,
        'schedules',
        schedule.id,
        'insert',
        JSON.stringify(schedule)
      );

      return { id: schedule.id, changes: result.changes };
    });
  });

  ipcMain.handle('schedule:update', async (_event, { id, ...updates }) => {
    const db = getDatabase();

    return atomic(() => {
      const setClause = Object.keys(updates)
        .map((key) => `${key} = ?`)
        .join(', ');
      const values = Object.values(updates);

      const result = db.prepare(
        `UPDATE schedules SET ${setClause} WHERE id = ?`
      ).run(...values, id);

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `schedule-${Date.now()}`,
        'schedules',
        id,
        'update',
        JSON.stringify({ id, ...updates })
      );

      return { id, changes: result.changes };
    });
  });

  ipcMain.handle('schedule:delete', async (_event, { id }) => {
    const db = getDatabase();

    return atomic(() => {
      const result = db.prepare('DELETE FROM schedules WHERE id = ?').run(id);

      // Outbox entry so Feature #9 can sync this change to the cloud
      db.prepare(
        `INSERT INTO sync_outbox (id, table_name, record_id, operation, payload)
         VALUES (?, ?, ?, ?, ?)`
      ).run(
        `schedule-${Date.now()}`,
        'schedules',
        id,
        'delete',
        JSON.stringify({ id })
      );

      return { id, changes: result.changes };
    });
  });

  // IPC handlers for reminders (Feature #4, Step 4.3)
  // Surfaces upcoming assignments and today's schedule entries (P2)
  ipcMain.handle('reminder:upcoming-assignments', async (_event, cohortId: string) => {
    const db = getDatabase();
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    return db.prepare(
      `SELECT * FROM assignments
       WHERE cohort_id = ? AND due_date IS NOT NULL AND due_date <= ?
       ORDER BY due_date ASC`
    ).all(cohortId, sevenDaysFromNow.toISOString().split('T')[0]);
  });

  ipcMain.handle('reminder:schedule-today', async (_event, cohortId: string) => {
    const db = getDatabase();
    const today = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.
    return db.prepare(
      'SELECT * FROM schedules WHERE cohort_id = ? AND day_of_week = ? ORDER BY start_time ASC'
    ).all(cohortId, today);
  });

  launchStartedAt = Date.now();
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
