import { ipcMain, dialog, app, BrowserWindow } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import { closePresentationsForDeck } from './pdf.ipc';
import type { Deck } from '../../src/domain/decks/deck.entity';

/**
 * Sanitize a filename into a human-readable, URL-safe ID.
 * e.g., "Introduction to CS.pdf" -> "introduction-to-cs"
 */
function sanitizeId(fileName: string): string {
  return (
    fileName
      .replace(/\.[^/.]+$/, '') // strip extension
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-') // replace non-alphanumeric runs with single dash
      .replace(/^-+|-+$/g, '') || 'material'
  );
}

function getManagedCohortsRoot(): string {
  return path.join(app.getPath('userData'), 'ClassPresenter', 'cohorts');
}

function getUniqueDestPath(destDir: string, fileName: string): string {
  const ext = path.extname(fileName);
  const stem = path.basename(fileName, ext);
  let candidate = path.join(destDir, fileName);
  let counter = 1;
  while (fs.existsSync(candidate)) {
    candidate = path.join(destDir, `${stem}-${counter}${ext}`);
    counter += 1;
  }
  return candidate;
}

async function importPdfFiles(
  repo: DeckRepositorySqlite,
  cohortId: string,
  filePaths: string[]
): Promise<Deck[]> {
  const importedDecks: Deck[] = [];
  const deckDestDir = path.join(getManagedCohortsRoot(), cohortId);
  fs.mkdirSync(deckDestDir, { recursive: true });

  for (const filePath of filePaths) {
    const fileName = path.basename(filePath);
    let totalSlides = 0;

    try {
      const pdfBytes = fs.readFileSync(filePath);
      const pdfDoc = await PDFDocument.load(pdfBytes);
      totalSlides = pdfDoc.getPageCount();
    } catch (err) {
      console.error(`Error processing file ${filePath}:`, err);
      continue;
    }

    // Ensure globally unique deck ID (decks.id is PRIMARY KEY)
    const baseId = sanitizeId(fileName);
    let deckId = baseId;
    let counter = 1;
    while (await repo.get(deckId)) {
      deckId = `${baseId}-${counter}`;
      counter += 1;
    }

    // Never silently reuse/overwrite an existing file with the same name
    const destFilePath = getUniqueDestPath(deckDestDir, fileName);
    fs.copyFileSync(filePath, destFilePath);

    const now = new Date().toISOString();
    const deck: Deck = {
      id: deckId,
      cohortId,
      name: fileName,
      totalSlides,
      filePath: destFilePath,
      fileType: 'pdf',
      createdAt: now,
      updatedAt: now,
    };

    atomic((database) => {
      database
        .prepare(
          `INSERT INTO decks (id, cohort_id, name, total_slides, file_path, file_type, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          deck.id,
          deck.cohortId,
          deck.name,
          deck.totalSlides,
          deck.filePath,
          deck.fileType,
          deck.createdAt,
          deck.updatedAt
        );
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'decks',
        record_id: deck.id,
        operation: 'insert',
        payload: JSON.stringify({
          cohortId: deck.cohortId,
          name: deck.name,
          totalSlides: deck.totalSlides,
          filePath: deck.filePath,
          fileType: deck.fileType,
        }),
      });
    });

    importedDecks.push(deck);
  }

  return importedDecks;
}

export function registerDeckIpcHandlers(db: Database.Database): void {
  const repo = new DeckRepositorySqlite(db);

  ipcMain.handle(
    'deck:get-or-create',
    async (
      _event,
      {
        id,
        name,
        totalSlides,
        cohortId,
        filePath,
        fileType,
      }: {
        id: string;
        name: string;
        totalSlides: number;
        cohortId: string;
        filePath: string;
        fileType: 'pdf';
      }
    ) => {
      return repo.getOrCreate(id, name, totalSlides, cohortId, filePath, fileType);
    }
  );

  ipcMain.handle('deck:get', async (_event, id: string) => {
    return repo.get(id);
  });

  ipcMain.handle(
    'deck:update-total-slides',
    async (_event, { id, totalSlides }: { id: string; totalSlides: number }) => {
      const existing = await repo.get(id);
      if (!existing) return null;

      let updated: Deck | null = null;
      atomic((database) => {
        const now = new Date().toISOString();
        database
          .prepare('UPDATE decks SET total_slides = ?, updated_at = ? WHERE id = ?')
          .run(totalSlides, now, id);
        updated = { ...existing, totalSlides, updatedAt: now };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'decks',
          record_id: id,
          operation: 'update',
          payload: JSON.stringify({ id, totalSlides }),
        });
      });

      return updated;
    }
  );

  ipcMain.handle('deck:list-by-cohort', async (_event, cohortId: string) => {
    return repo.listByCohort(cohortId);
  });

  // Import PDF files via dialog
  ipcMain.handle('deck:import-file', async (_event, cohortId: string) => {
    const result = await dialog.showOpenDialog({
      title: 'Select PDF File',
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile', 'multiSelections'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { cancelled: true };
    }

    const importedDecks = await importPdfFiles(repo, cohortId, result.filePaths);
    return { success: true, decks: importedDecks };
  });

  // Import multiple PDF files for a cohort (programmatic, no dialog)
  ipcMain.handle(
    'deck:import-files',
    async (_event, { cohortId, filePaths }: { cohortId: string; filePaths: string[] }) => {
      if (!filePaths || filePaths.length === 0) {
        return { success: true, decks: [] };
      }

      const importedDecks = await importPdfFiles(repo, cohortId, filePaths);
      return { success: true, decks: importedDecks };
    }
  );

  // Open a file dialog to select multiple PDF files (returns paths, no import)
  ipcMain.handle('deck:select-files', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Select PDF Files',
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'All Files', extensions: ['*'] },
      ],
      properties: ['openFile', 'multiSelections'],
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { cancelled: true, filePaths: [] };
    }

    return {
      success: true,
      filePaths: result.filePaths,
      fileNames: result.filePaths.map((p) => path.basename(p)),
    };
  });

  // Delete a deck, append outbox entry, and clean up managed copy on disk
  ipcMain.handle('deck:delete', async (_event, { id }: { id: string }) => {
    const existing = await repo.get(id);
    if (!existing) return false;

    let deleted = false;
    atomic((database) => {
      const result = database.prepare('DELETE FROM decks WHERE id = ?').run(id);
      deleted = result.changes > 0;
      if (deleted) {
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'decks',
          record_id: id,
          operation: 'delete',
          payload: JSON.stringify({ id, cohortId: existing.cohortId }),
        });

        // slide_notes has no FK to decks, so ON DELETE CASCADE never reaches it.
        // Clean the notes explicitly and outbox each row so cloud sync learns about it.
        const noteRows = database
          .prepare('SELECT id FROM slide_notes WHERE deck_id = ?')
          .all(id) as Array<{ id: string }>;
        if (noteRows.length > 0) {
          database.prepare('DELETE FROM slide_notes WHERE deck_id = ?').run(id);
          for (const row of noteRows) {
            addOutboxEntry(database, {
              id: `outbox-${randomUUID()}`,
              table_name: 'slide_notes',
              record_id: row.id,
              operation: 'delete',
              payload: JSON.stringify({ id: row.id, deckId: id }),
            });
          }
        }
      }
    });

    if (deleted && existing.filePath) {
      const managedRoot = path.resolve(getManagedCohortsRoot());
      const resolvedFile = path.resolve(existing.filePath);
      if (resolvedFile.startsWith(managedRoot + path.sep) && fs.existsSync(resolvedFile)) {
        try {
          fs.unlinkSync(resolvedFile);
        } catch (err) {
          console.error(`Failed to remove deleted deck file ${resolvedFile}:`, err);
        }
      }
    }

    if (deleted) {
      // Tear down any window still presenting this deck, then tell every renderer to
      // close tabs bound to it, so nothing keeps rendering or tracking a missing deck.
      closePresentationsForDeck(id);
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          win.webContents.send('deck:deleted', { deckId: id });
        }
      }
    }

    return deleted;
  });
}
