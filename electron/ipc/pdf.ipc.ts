import { ipcMain, BrowserWindow, dialog, screen, type WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import { ProgressRepositorySqlite } from '../adapters/sqlite/progress.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';

type PresentationWindowMode = 'single' | 'single-external' | 'dual' | 'practice';

interface PresentationSession {
  id: string;
  filePath: string;
  deckId: string;
  cohortId: string | null;
  currentSlide: number;
  lastSlideChangeAt: number;
  // `paused` is the effective timing state (manual pause OR blanked screen).
  // The two inputs are tracked separately so one never silently clears the other.
  paused: boolean;
  manuallyPaused: boolean;
  blanked: boolean;
  audienceWindow: BrowserWindow | null;
  consoleWindow: BrowserWindow | null;
  // webContents IDs captured at creation so map entries can always be released,
  // even after the window is destroyed (when win.webContents is unreachable).
  audienceContentsId: number | null;
  consoleContentsId: number | null;
  audienceDisplayId: number | null;
  consoleDisplayId: number | null;
  closed: boolean;
}

// Map every WebContents ID (audience or console) back to its shared session
const sessionByContentsId = new Map<number, PresentationSession>();
// Unique live sessions, so a whole presentation can be found and torn down by deck.
const activeSessions = new Set<PresentationSession>();
const IDLE_THRESHOLD_MS = 10 * 60 * 1000;

function getSession(contents: WebContents): PresentationSession | undefined {
  return sessionByContentsId.get(contents.id);
}

function broadcastSlideChanged(
  excludeIds: Set<number>,
  cohortId: string | null,
  deckId: string,
  slideNumber: number
): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && !excludeIds.has(win.webContents.id)) {
      win.webContents.send('pdf:slide-changed', { cohortId, deckId, slideNumber });
    }
  }
}

function recordSlideTransition(
  session: PresentationSession,
  newSlide: number,
  senderId: number
): void {
  const now = Date.now();
  const previousSlide = session.currentSlide;
  const durationMs = Math.max(0, now - session.lastSlideChangeAt);

  if (session.cohortId) {
    const cohortId = session.cohortId;
    const deckId = session.deckId;
    const progressId = `${cohortId}-${deckId}`;
    const timingId = `timing-${randomUUID()}`;
    const eventType = durationMs > IDLE_THRESHOLD_MS ? 'idle' : 'slide_active';

    atomic((database) => {
      if (!session.paused && newSlide !== previousSlide && durationMs > 0) {
        const ts = new Date(now).toISOString();
        database
          .prepare(
            `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(timingId, cohortId, deckId, previousSlide, eventType, durationMs, ts);
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'timing_events',
          record_id: timingId,
          operation: 'insert',
          payload: JSON.stringify({
            cohortId,
            deckId,
            slideNumber: previousSlide,
            eventType,
            durationMs,
          }),
        });
      }

      const ts = new Date(now).toISOString();
      database
        .prepare(
          `INSERT INTO progress (id, cohort_id, deck_id, slide_number, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(cohort_id, deck_id) DO UPDATE SET
             slide_number = excluded.slide_number,
             updated_at = excluded.updated_at`
        )
        .run(progressId, cohortId, deckId, newSlide, ts);
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'progress',
        record_id: progressId,
        operation: 'update',
        payload: JSON.stringify({ cohortId, deckId, slideNumber: newSlide }),
      });
    });

    const excludeIds = new Set<number>([senderId]);
    if (session.audienceWindow && !session.audienceWindow.isDestroyed()) {
      excludeIds.add(session.audienceWindow.webContents.id);
    }
    if (session.consoleWindow && !session.consoleWindow.isDestroyed()) {
      excludeIds.add(session.consoleWindow.webContents.id);
    }
    broadcastSlideChanged(excludeIds, cohortId, deckId, newSlide);
  }

  // Forward slide change to the paired window (console -> audience or audience -> console)
  if (
    session.audienceWindow &&
    !session.audienceWindow.isDestroyed() &&
    session.audienceWindow.webContents.id !== senderId
  ) {
    session.audienceWindow.webContents.send('pdf:go-to-slide', newSlide);
  }
  if (
    session.consoleWindow &&
    !session.consoleWindow.isDestroyed() &&
    session.consoleWindow.webContents.id !== senderId
  ) {
    session.consoleWindow.webContents.send('pdf:go-to-slide', newSlide);
  }

  session.currentSlide = newSlide;
  session.lastSlideChangeAt = now;
}

function recordPauseResume(session: PresentationSession, paused: boolean): void {
  const now = Date.now();
  if (session.cohortId) {
    const cohortId = session.cohortId;
    const deckId = session.deckId;
    const slideNumber = session.currentSlide;
    const durationMs = Math.max(0, now - session.lastSlideChangeAt);

    atomic((database) => {
      const ts = new Date(now).toISOString();
      if (paused && !session.paused && durationMs > 0) {
        const activeId = `timing-${randomUUID()}`;
        const activeType = durationMs > IDLE_THRESHOLD_MS ? 'idle' : 'slide_active';
        database
          .prepare(
            `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(activeId, cohortId, deckId, slideNumber, activeType, durationMs, ts);
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'timing_events',
          record_id: activeId,
          operation: 'insert',
          payload: JSON.stringify({ cohortId, deckId, slideNumber, eventType: activeType, durationMs }),
        });
      }

      const eventType = paused ? 'pause' : 'resume';
      const timingId = `timing-${randomUUID()}`;
      database
        .prepare(
          `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(timingId, cohortId, deckId, slideNumber, eventType, 0, ts);
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'timing_events',
        record_id: timingId,
        operation: 'insert',
        payload: JSON.stringify({ cohortId, deckId, slideNumber, eventType, durationMs: 0 }),
      });
    });
  }

  session.paused = paused;
  session.lastSlideChangeAt = now;
}

// Recompute the effective pause state. recordPauseResume is only invoked on an actual
// transition, so no duplicate pause/resume rows are written when the state is unchanged.
function updatePauseState(session: PresentationSession): void {
  const effective = session.manuallyPaused || session.blanked;
  if (effective !== session.paused) {
    recordPauseResume(session, effective);
  }
}

function closeSession(session: PresentationSession, flushTiming = true): void {
  if (session.closed) return;
  session.closed = true;
  activeSessions.delete(session);

  const audience = session.audienceWindow;
  const consoleWin = session.consoleWindow;

  // Always release the map entries using the IDs captured at creation. The window
  // that triggered teardown is already destroyed by the time its 'closed' event fires,
  // so reading win.webContents here would either throw or be skipped, leaking a stale
  // session that Electron's webContents-ID reuse could later hand to a new window.
  if (session.audienceContentsId !== null) {
    sessionByContentsId.delete(session.audienceContentsId);
  }
  if (session.consoleContentsId !== null) {
    sessionByContentsId.delete(session.consoleContentsId);
  }

  if (flushTiming && session.cohortId && !session.paused) {
    const now = Date.now();
    const durationMs = Math.max(0, now - session.lastSlideChangeAt);
    if (durationMs > 0) {
      const timingId = `timing-${randomUUID()}`;
      const ts = new Date(now).toISOString();
      const eventType = durationMs > IDLE_THRESHOLD_MS ? 'idle' : 'slide_active';
      try {
        atomic((database) => {
          database
            .prepare(
              `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            )
            .run(timingId, session.cohortId, session.deckId, session.currentSlide, eventType, durationMs, ts);
          addOutboxEntry(database, {
            id: `outbox-${randomUUID()}`,
            table_name: 'timing_events',
            record_id: timingId,
            operation: 'insert',
            payload: JSON.stringify({
              cohortId: session.cohortId,
              deckId: session.deckId,
              slideNumber: session.currentSlide,
              eventType,
              durationMs,
            }),
          });
        });
        broadcastSlideChanged(new Set(), session.cohortId, session.deckId, session.currentSlide);
      } catch (err) {
        console.error('[pdf:closeSession] Failed to flush final timing event:', err);
      }
    }
  }

  if (audience && !audience.isDestroyed()) {
    audience.close();
  }
  if (consoleWin && !consoleWin.isDestroyed()) {
    consoleWin.close();
  }
}

// Tear down every presentation currently showing the given deck. Called when a deck
// is deleted so no window keeps rendering and no tracking write targets a missing deck.
export function closePresentationsForDeck(deckId: string): void {
  for (const session of [...activeSessions]) {
    if (session.deckId === deckId) {
      closeSession(session, false);
    }
  }
}

function getDisplayBoundsById(displayId: number | null) {
  const all = screen.getAllDisplays();
  return all.find((d) => d.id === displayId) ?? screen.getPrimaryDisplay();
}

export function registerPdfIpcHandlers(db: Database.Database): void {
  const deckRepo = new DeckRepositorySqlite(db);
  const progressRepo = new ProgressRepositorySqlite(db);

  // List connected displays (laptop screen, HDMI/VGA projector, external monitors)
  ipcMain.handle('display:list', () => {
    const primaryId = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().map((d, index) => ({
      id: d.id,
      label: d.label || (d.id === primaryId ? 'Primary Display' : `External Display ${index + 1}`),
      width: d.bounds.width,
      height: d.bounds.height,
      isPrimary: d.id === primaryId,
    }));
  });

  // Open file dialog to select a PDF file
  ipcMain.handle('pdf:select-file', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select PDF File to Present',
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { cancelled: true };
    }

    const filePath = result.filePaths[0];
    const fileName = path.basename(filePath);

    let totalSlides = 0;
    try {
      const pdfBytes = fs.readFileSync(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      totalSlides = pdfDoc.getPageCount();
    } catch (err) {
      console.error(`Error reading PDF ${filePath}:`, err);
      totalSlides = 0;
    }

    return {
      success: true,
      filePath,
      fileName,
      totalSlides,
    };
  });

  // Read raw PDF bytes for the in-tab viewer so pdf.js avoids file:// CORS blocks in dev
  ipcMain.handle('pdf:read-file', async (_event, filePath: string) => {
    if (!filePath || typeof filePath !== 'string') {
      throw new Error('Invalid PDF file path.');
    }
    const resolved = path.resolve(filePath);
    if (path.extname(resolved).toLowerCase() !== '.pdf') {
      throw new Error('Only PDF files can be opened.');
    }
    if (!fs.existsSync(resolved)) {
      throw new Error(`PDF file not found: ${resolved}`);
    }
    const buf = fs.readFileSync(resolved);
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  });

  // Open presentation: single, single-external, dual-screen presenter view, or practice console
  ipcMain.handle(
    'pdf:open-presentation',
    async (
      _event,
      {
        filePath,
        deckId,
        cohortId,
        mode = 'single',
        displayId,
      }: {
        filePath: string;
        deckId: string;
        cohortId?: string | null;
        mode?: PresentationWindowMode;
        displayId?: number;
      }
    ) => {
      let createdSession: PresentationSession | null = null;
      try {
        const resolvedCohortId = cohortId ?? null;
        let initialSlide = 1;
        if (resolvedCohortId) {
          const saved = await progressRepo.get(resolvedCohortId, deckId);
          if (saved && saved.slideNumber >= 1) {
            initialSlide = saved.slideNumber;
          }
        }

        const primary = screen.getPrimaryDisplay();
        const externals = screen.getAllDisplays().filter((d) => d.id !== primary.id);
        const chosenExternal =
          externals.find((d) => d.id === displayId) ?? externals[0] ?? primary;

        const session: PresentationSession = {
          id: randomUUID(),
          filePath,
          deckId,
          cohortId: resolvedCohortId,
          currentSlide: initialSlide,
          lastSlideChangeAt: Date.now(),
          paused: false,
          manuallyPaused: false,
          blanked: false,
          audienceWindow: null,
          consoleWindow: null,
          audienceContentsId: null,
          consoleContentsId: null,
          audienceDisplayId: null,
          consoleDisplayId: null,
          closed: false,
        };
        createdSession = session;
        activeSessions.add(session);

        const preloadPath = path.join(__dirname, '..', 'renderer', 'preload.js');

        const createAudienceWindow = async (targetDisplay: Electron.Display, isDual: boolean) => {
          const win = new BrowserWindow({
            x: targetDisplay.bounds.x,
            y: targetDisplay.bounds.y,
            width: targetDisplay.bounds.width,
            height: targetDisplay.bounds.height,
            frame: false,
            fullscreen: true,
            backgroundColor: '#000000',
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              preload: preloadPath,
            },
          });
          session.audienceWindow = win;
          session.audienceDisplayId = targetDisplay.id;
          session.audienceContentsId = win.webContents.id;
          sessionByContentsId.set(win.webContents.id, session);

          win.on('closed', () => closeSession(session));
          await win.loadFile(path.join(__dirname, '..', 'renderer', 'pdf-presenter.html'), {
            query: {
              filePath,
              deckId,
              initialSlide: String(initialSlide),
              role: isDual ? 'audience' : 'single',
            },
          });
          return win;
        };

        const createConsoleWindow = async (targetDisplay: Electron.Display, hasAudience: boolean) => {
          const win = new BrowserWindow({
            x: targetDisplay.bounds.x + 40,
            y: targetDisplay.bounds.y + 40,
            width: Math.min(1280, targetDisplay.workArea.width - 80),
            height: Math.min(820, targetDisplay.workArea.height - 80),
            backgroundColor: '#0f172a',
            title: 'Presenter View',
            autoHideMenuBar: true,
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              preload: preloadPath,
            },
          });
          session.consoleWindow = win;
          session.consoleDisplayId = targetDisplay.id;
          session.consoleContentsId = win.webContents.id;
          sessionByContentsId.set(win.webContents.id, session);

          win.on('closed', () => closeSession(session));
          await win.loadFile(path.join(__dirname, '..', 'renderer', 'presenter-console.html'), {
            query: {
              filePath,
              deckId,
              initialSlide: String(initialSlide),
              hasAudience: hasAudience ? '1' : '0',
            },
          });
          win.focus();
          return win;
        };

        if (mode === 'dual' && externals.length > 0) {
          await createAudienceWindow(chosenExternal, true);
          await createConsoleWindow(primary, true);
          return { success: true, windowId: session.consoleWindow?.id };
        }

        if (mode === 'practice') {
          await createConsoleWindow(primary, false);
          return { success: true, windowId: session.consoleWindow?.id };
        }

        if (mode === 'single-external' && externals.length > 0) {
          await createAudienceWindow(chosenExternal, false);
          return { success: true, windowId: session.audienceWindow?.id };
        }

        await createAudienceWindow(primary, false);
        return { success: true, windowId: session.audienceWindow?.id };
      } catch (err) {
        console.error('[pdf:open-presentation] Error creating window:', err);
        // If the session was created, tear down any window that already opened so a
        // failed dual-screen start never strands a fullscreen window on the projector.
        // Skip the timing flush: the presentation never actually started.
        if (createdSession) {
          closeSession(createdSession, false);
        }
        return { success: false, error: (err as Error).message };
      }
    }
  );

  // Swap projector and presenter console displays if Windows picked the wrong screen
  ipcMain.on('pdf:swap-screens', (event) => {
    const session = getSession(event.sender);
    if (!session || !session.audienceWindow || !session.consoleWindow) return;
    if (session.audienceWindow.isDestroyed() || session.consoleWindow.isDestroyed()) return;

    const oldAudienceId = session.audienceDisplayId;
    const oldConsoleId = session.consoleDisplayId;
    const newAudienceDisplay = getDisplayBoundsById(oldConsoleId);
    const newConsoleDisplay = getDisplayBoundsById(oldAudienceId);

    session.audienceWindow.setFullScreen(false);
    session.audienceWindow.setBounds(newAudienceDisplay.bounds);
    session.audienceWindow.setFullScreen(true);

    session.consoleWindow.setBounds({
      x: newConsoleDisplay.bounds.x + 40,
      y: newConsoleDisplay.bounds.y + 40,
      width: Math.min(1280, newConsoleDisplay.workArea.width - 80),
      height: Math.min(820, newConsoleDisplay.workArea.height - 80),
    });
    session.consoleWindow.focus();

    session.audienceDisplayId = newAudienceDisplay.id;
    session.consoleDisplayId = newConsoleDisplay.id;
  });

  ipcMain.on('pdf:set-blank-mode', (event, mode: 'black' | 'white' | null) => {
    const session = getSession(event.sender);
    if (!session) return;
    // Mirror the blank state to every presentation window except the sender, so the
    // presenter console and the projector never disagree about what is on screen.
    const senderId = event.sender.id;
    if (
      session.audienceWindow &&
      !session.audienceWindow.isDestroyed() &&
      session.audienceWindow.webContents.id !== senderId
    ) {
      session.audienceWindow.webContents.send('pdf:apply-blank-mode', mode);
    }
    if (
      session.consoleWindow &&
      !session.consoleWindow.isDestroyed() &&
      session.consoleWindow.webContents.id !== senderId
    ) {
      session.consoleWindow.webContents.send('pdf:apply-blank-mode', mode);
    }
    // Blanking pauses the timing clock; unblanking resumes only if not manually paused.
    session.blanked = mode !== null;
    updatePauseState(session);
  });

  ipcMain.on('pdf:set-paused', (event, paused: boolean) => {
    const session = getSession(event.sender);
    if (!session) return;
    session.manuallyPaused = Boolean(paused);
    updatePauseState(session);
  });

  ipcMain.on('pdf:end-presentation', (event) => {
    const session = getSession(event.sender);
    if (!session) return;
    closeSession(session);
  });

  // Get deck info by ID
  ipcMain.handle('deck:get-by-id', async (_event, id: string) => {
    const deck = await deckRepo.get(id);
    return deck || null;
  });

  // Get the current slide for the window that sent the message
  ipcMain.handle('pdf:get-current-slide', (event) => {
    const session = getSession(event.sender);
    return session ? session.currentSlide : 1;
  });

  ipcMain.on('pdf:set-current-slide', (event, slideNumber: number) => {
    const session = getSession(event.sender);
    if (!session || !Number.isInteger(slideNumber) || slideNumber < 1) return;
    try {
      recordSlideTransition(session, slideNumber, event.sender.id);
    } catch (err) {
      console.error('[pdf:set-current-slide] Failed to persist progress:', err);
    }
  });

  ipcMain.on('pdf:navigate-to-slide', (event, slideNumber: number) => {
    const session = getSession(event.sender);
    if (!session || !Number.isInteger(slideNumber) || slideNumber < 1) return;
    try {
      recordSlideTransition(session, slideNumber, event.sender.id);
    } catch (err) {
      console.error('[pdf:navigate-to-slide] Failed to persist progress:', err);
    }
  });

  ipcMain.on('pdf:presentation-closed', (event) => {
    const session = getSession(event.sender);
    if (session) closeSession(session);
  });

  // Speaker notes (persisted per deck + page for Presenter Console)
  ipcMain.handle(
    'notes:get',
    async (_event, { deckId, pageNumber }: { deckId: string; pageNumber: number }) => {
      const row = db
        .prepare('SELECT content FROM slide_notes WHERE deck_id = ? AND page_number = ?')
        .get(deckId, pageNumber) as { content: string } | undefined;
      return row?.content ?? '';
    }
  );

  ipcMain.handle(
    'notes:save',
    async (
      _event,
      { deckId, pageNumber, content }: { deckId: string; pageNumber: number; content: string }
    ) => {
      const id = `${deckId}-p${pageNumber}`;
      const now = new Date().toISOString();
      atomic((database) => {
        database
          .prepare(
            `INSERT INTO slide_notes (id, deck_id, page_number, content, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(deck_id, page_number) DO UPDATE SET
               content = excluded.content,
               updated_at = excluded.updated_at`
          )
          .run(id, deckId, pageNumber, content, now);
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'slide_notes',
          record_id: id,
          operation: 'update',
          payload: JSON.stringify({ deckId, pageNumber, content, updatedAt: now }),
        });
      });
      return true;
    }
  );

  // PDF highlight annotations (stored per cohort + deck without mutating source PDF)
  ipcMain.handle(
    'pdf:list-highlights',
    async (_event, { cohortId, deckId }: { cohortId: string; deckId: string }) => {
      const rows = db
        .prepare(
          `SELECT id, cohort_id, deck_id, page_number, color, text, rects_json, created_at
           FROM pdf_highlights
           WHERE cohort_id = ? AND deck_id = ?
           ORDER BY page_number ASC, created_at ASC`
        )
        .all(cohortId, deckId) as Array<{
        id: string;
        cohort_id: string;
        deck_id: string;
        page_number: number;
        color: string;
        text: string;
        rects_json: string;
        created_at: string;
      }>;

      return rows.map((row) => ({
        id: row.id,
        cohortId: row.cohort_id,
        deckId: row.deck_id,
        pageNumber: row.page_number,
        color: row.color,
        text: row.text,
        rects: JSON.parse(row.rects_json) as Array<{ x: number; y: number; w: number; h: number }>,
        createdAt: row.created_at,
      }));
    }
  );

  ipcMain.handle(
    'pdf:add-highlight',
    async (
      _event,
      input: {
        id: string;
        cohortId: string;
        deckId: string;
        pageNumber: number;
        color: string;
        text: string;
        rects: Array<{ x: number; y: number; w: number; h: number }>;
      }
    ) => {
      const now = new Date().toISOString();
      const rectsJson = JSON.stringify(input.rects);
      atomic((database) => {
        database
          .prepare(
            `INSERT INTO pdf_highlights (id, cohort_id, deck_id, page_number, color, text, rects_json, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            input.id,
            input.cohortId,
            input.deckId,
            input.pageNumber,
            input.color,
            input.text,
            rectsJson,
            now
          );
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'pdf_highlights',
          record_id: input.id,
          operation: 'insert',
          payload: JSON.stringify({ ...input, createdAt: now }),
        });
      });

      return { ...input, createdAt: now };
    }
  );

  ipcMain.handle('pdf:delete-highlight', async (_event, { id }: { id: string }) => {
    let deleted = false;
    atomic((database) => {
      const result = database.prepare('DELETE FROM pdf_highlights WHERE id = ?').run(id);
      deleted = result.changes > 0;
      if (deleted) {
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'pdf_highlights',
          record_id: id,
          operation: 'delete',
          payload: JSON.stringify({ id }),
        });
      }
    });
    return deleted;
  });
}
