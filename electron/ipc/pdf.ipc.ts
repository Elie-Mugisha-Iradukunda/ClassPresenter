import { ipcMain, BrowserWindow, dialog, type WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import { ProgressRepositorySqlite } from '../adapters/sqlite/progress.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';

// Tracks active presentation windows so slide navigation state lives per window.
interface PresentationWindowState {
  filePath: string;
  deckId: string;
  cohortId: string | null;
  currentSlide: number;
  lastSlideChangeAt: number;
}

const presentationWindows = new Map<number, PresentationWindowState>();

function getWindowState(contents: WebContents): PresentationWindowState | undefined {
  return presentationWindows.get(contents.id);
}

function broadcastSlideChanged(
  senderId: number | null,
  cohortId: string | null,
  deckId: string,
  slideNumber: number
): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed() && win.webContents.id !== senderId) {
      win.webContents.send('pdf:slide-changed', { cohortId, deckId, slideNumber });
    }
  }
}

function recordSlideTransition(
  state: PresentationWindowState,
  newSlide: number,
  senderId: number
): void {
  const now = Date.now();
  const previousSlide = state.currentSlide;
  const durationMs = Math.max(0, now - state.lastSlideChangeAt);

  if (state.cohortId) {
    const cohortId = state.cohortId;
    const deckId = state.deckId;
    const progressId = `${cohortId}-${deckId}`;
    const timingId = `timing-${randomUUID()}`;

    atomic((database) => {
      if (newSlide !== previousSlide && durationMs > 0) {
        const ts = new Date(now).toISOString();
        database
          .prepare(
            `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          )
          .run(timingId, cohortId, deckId, previousSlide, 'slide_active', durationMs, ts);
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'timing_events',
          record_id: timingId,
          operation: 'insert',
          payload: JSON.stringify({
            cohortId,
            deckId,
            slideNumber: previousSlide,
            eventType: 'slide_active',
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

    broadcastSlideChanged(senderId, cohortId, deckId, newSlide);
  }

  state.currentSlide = newSlide;
  state.lastSlideChangeAt = now;
}

function flushAndCleanupWindow(webContentsId: number): void {
  const state = presentationWindows.get(webContentsId);
  if (!state) return;
  presentationWindows.delete(webContentsId);

  if (!state.cohortId) return;

  const now = Date.now();
  const durationMs = Math.max(0, now - state.lastSlideChangeAt);
  if (durationMs <= 0) return;

  const timingId = `timing-${randomUUID()}`;
  const ts = new Date(now).toISOString();
  const cohortId = state.cohortId;
  const deckId = state.deckId;
  const slideNumber = state.currentSlide;

  try {
    atomic((database) => {
      database
        .prepare(
          `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(timingId, cohortId, deckId, slideNumber, 'slide_active', durationMs, ts);
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'timing_events',
        record_id: timingId,
        operation: 'insert',
        payload: JSON.stringify({
          cohortId,
          deckId,
          slideNumber,
          eventType: 'slide_active',
          durationMs,
        }),
      });
    });
    broadcastSlideChanged(webContentsId, cohortId, deckId, slideNumber);
  } catch (err) {
    console.error('[pdf:flushAndCleanupWindow] Failed to flush final timing event:', err);
  }
}

export function registerPdfIpcHandlers(db: Database.Database): void {
  const deckRepo = new DeckRepositorySqlite(db);
  const progressRepo = new ProgressRepositorySqlite(db);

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

  // Open a PDF in a new full-screen presentation window
  ipcMain.handle(
    'pdf:open-presentation',
    async (
      _event,
      {
        filePath,
        deckId,
        cohortId,
      }: { filePath: string; deckId: string; cohortId?: string | null }
    ) => {
      console.log('[pdf:open-presentation] Opening PDF:', filePath, 'deckId:', deckId, 'cohortId:', cohortId);

      try {
        const resolvedCohortId = cohortId ?? null;
        let initialSlide = 1;
        if (resolvedCohortId) {
          const saved = await progressRepo.get(resolvedCohortId, deckId);
          if (saved && saved.slideNumber >= 1) {
            initialSlide = saved.slideNumber;
          }
        }

        const pdfWindow = new BrowserWindow({
          width: 1200,
          height: 800,
          frame: false,
          fullscreen: true,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, '..', 'renderer', 'preload.js'),
          },
        });

        const webContentsId = pdfWindow.webContents.id;
        presentationWindows.set(webContentsId, {
          filePath,
          deckId,
          cohortId: resolvedCohortId,
          currentSlide: initialSlide,
          lastSlideChangeAt: Date.now(),
        });

        pdfWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
          console.error('[pdf:open-presentation] Failed to load:', errorCode, errorDescription, validatedURL);
        });

        pdfWindow.webContents.on('did-finish-load', () => {
          console.log('[pdf:open-presentation] Load finished successfully');
        });

        await pdfWindow.loadFile(path.join(__dirname, '..', 'renderer', 'pdf-presenter.html'), {
          query: {
            filePath,
            deckId,
            initialSlide: String(initialSlide),
          },
        });

        pdfWindow.on('closed', () => {
          flushAndCleanupWindow(webContentsId);
        });

        return { success: true, windowId: pdfWindow.id };
      } catch (err) {
        console.error('[pdf:open-presentation] Error creating window:', err);
        return { success: false, error: (err as Error).message };
      }
    }
  );

  // Get deck info by ID
  ipcMain.handle('deck:get-by-id', async (_event, id: string) => {
    const deck = await deckRepo.get(id);
    return deck || null;
  });

  // Get the current slide for the window that sent the message
  ipcMain.handle('pdf:get-current-slide', (event) => {
    const state = getWindowState(event.sender);
    return state ? state.currentSlide : 1;
  });

  // Set the current slide for the window that sent the message (persisted when cohort-scoped)
  ipcMain.on('pdf:set-current-slide', (event, slideNumber: number) => {
    const state = getWindowState(event.sender);
    if (!state || !Number.isInteger(slideNumber) || slideNumber < 1) return;
    try {
      recordSlideTransition(state, slideNumber, event.sender.id);
    } catch (err) {
      console.error('[pdf:set-current-slide] Failed to persist progress:', err);
    }
  });

  // Navigate to a slide (persisted when cohort-scoped)
  ipcMain.on('pdf:navigate-to-slide', (event, slideNumber: number) => {
    const state = getWindowState(event.sender);
    if (!state || !Number.isInteger(slideNumber) || slideNumber < 1) return;
    try {
      recordSlideTransition(state, slideNumber, event.sender.id);
    } catch (err) {
      console.error('[pdf:navigate-to-slide] Failed to persist progress:', err);
    }
  });

  // Flush final timing event and clean up tracking when a presentation window reports it is closing
  ipcMain.on('pdf:presentation-closed', (event) => {
    flushAndCleanupWindow(event.sender.id);
  });
}
