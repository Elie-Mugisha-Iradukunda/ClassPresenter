import { ipcMain, dialog, app } from 'electron';
import Database from 'better-sqlite3';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';

/**
 * Sanitize a filename into a human-readable, URL-safe ID.
 * e.g., "Introduction to CS.pdf" -> "introduction-to-cs"
 */
function sanitizeId(fileName: string): string {
  return fileName
    .replace(/\.[^/.]+$/, '') // strip extension
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-') // replace non-alphanumeric runs with single dash
    .replace(/^-+|-+$/g, '') || 'material';
}

export function registerDeckIpcHandlers(db: Database.Database): void {
  const repo = new DeckRepositorySqlite(db);

  ipcMain.handle(
    'deck:get-or-create',
    async (_event, { id, name, totalSlides, cohortId, filePath, fileType }: { id: string; name: string; totalSlides: number; cohortId: string; filePath: string; fileType: 'pdf' }) => {
      return repo.getOrCreate(id, name, totalSlides, cohortId, filePath, fileType);
    }
  );

  ipcMain.handle(
    'deck:get',
    async (_event, id: string) => {
      return repo.get(id);
    }
  );

  ipcMain.handle(
    'deck:update-total-slides',
    async (_event, { id, totalSlides }: { id: string; totalSlides: number }) => {
      return repo.update(id, { totalSlides });
    }
  );

  ipcMain.handle(
    'deck:list-by-cohort',
    async (_event, cohortId: string) => {
      return repo.listByCohort(cohortId);
    }
  );

  // Import a PDF file as a deck
  ipcMain.handle(
    'deck:import-file',
    async (_event, cohortId: string) => {
      const result = await dialog.showOpenDialog({
        title: 'Select PDF File',
        filters: [
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile', 'multiSelections']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { cancelled: true };
      }

      const importedDecks = [];
      for (const filePath of result.filePaths) {
        const fileName = path.basename(filePath);
        let totalSlides = 0;
        let presentationFilePath: string;

        try {
          // PDF files: copy to cohort folder, count pages
          const pdfBytes = fs.readFileSync(filePath);
          const pdfDoc = await PDFDocument.load(pdfBytes);
          totalSlides = pdfDoc.getPageCount();
          presentationFilePath = filePath;
        } catch (err) {
          console.error(`Error processing file ${filePath}:`, err);
          continue; // Skip this file
        }

        // Avoid ID collisions within the same cohort by appending a counter
        const baseId = sanitizeId(fileName);
        let deckId = baseId;
        let counter = 1;
        while (await repo.get(deckId)) {
          deckId = `${baseId}-${counter}`;
          counter += 1;
        }
        const deckDestDir = path.join(
          app.getPath('userData'),
          'ClassPresenter',
          'cohorts',
          cohortId,
        );
        fs.mkdirSync(deckDestDir, { recursive: true });
        const destFilePath = path.join(deckDestDir, fileName);
        if (!fs.existsSync(destFilePath)) {
          fs.copyFileSync(filePath, destFilePath);
        }
        presentationFilePath = destFilePath;

        const outboxId = `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        atomic((database) => {
          repo.create({
            id: deckId,
            cohortId,
            name: fileName,
            totalSlides,
            filePath: presentationFilePath,
            fileType: 'pdf',
          });
          addOutboxEntry(database, {
            id: outboxId,
            table_name: 'decks',
            record_id: deckId,
            operation: 'insert',
            payload: JSON.stringify({
              cohortId,
              name: fileName,
              totalSlides,
              filePath: presentationFilePath,
              fileType: 'pdf',
            }),
          });
        });
        const deck = {
          id: deckId,
          cohortId,
          name: fileName,
          totalSlides,
          filePath: presentationFilePath,
          fileType: 'pdf',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        importedDecks.push(deck);
      }

      return { success: true, decks: importedDecks };
    }
  );

  // Import multiple PDF files as decks for a cohort (programmatic, no dialog)
  ipcMain.handle(
    'deck:import-files',
    async (_event, { cohortId, filePaths }: { cohortId: string; filePaths: string[] }) => {
      if (!filePaths || filePaths.length === 0) {
        return { success: true, decks: [] };
      }

      const importedDecks = [];
      for (const filePath of filePaths) {
        const fileName = path.basename(filePath);
        let totalSlides = 0;
        let presentationFilePath: string;

        try {
          const pdfBytes = fs.readFileSync(filePath);
          const pdfDoc = await PDFDocument.load(pdfBytes);
          totalSlides = pdfDoc.getPageCount();
          presentationFilePath = filePath;
        } catch (err) {
          console.error(`Error processing file ${filePath}:`, err);
          continue;
        }

        const baseId = sanitizeId(fileName);
        let deckId = baseId;
        let counter = 1;
        while (await repo.get(deckId)) {
          deckId = `${baseId}-${counter}`;
          counter += 1;
        }
        const deckDestDir = path.join(
          app.getPath('userData'),
          'ClassPresenter',
          'cohorts',
          cohortId,
        );
        fs.mkdirSync(deckDestDir, { recursive: true });
        const destFilePath = path.join(deckDestDir, fileName);
        if (!fs.existsSync(destFilePath)) {
          fs.copyFileSync(filePath, destFilePath);
        }
        presentationFilePath = destFilePath;

        const outboxId = `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        atomic((database) => {
          repo.create({
            id: deckId,
            cohortId,
            name: fileName,
            totalSlides,
            filePath: presentationFilePath,
            fileType: 'pdf',
          });
          addOutboxEntry(database, {
            id: outboxId,
            table_name: 'decks',
            record_id: deckId,
            operation: 'insert',
            payload: JSON.stringify({
              cohortId,
              name: fileName,
              totalSlides,
              filePath: presentationFilePath,
              fileType: 'pdf',
            }),
          });
        });
        const deck = {
          id: deckId,
          cohortId,
          name: fileName,
          totalSlides,
          filePath: presentationFilePath,
          fileType: 'pdf',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        importedDecks.push(deck);
      }

      return { success: true, decks: importedDecks };
    }
  );

  // Open a file dialog to select multiple PDF files (returns paths, no import)
  ipcMain.handle(
    'deck:select-files',
    async () => {
      const result = await dialog.showOpenDialog({
        title: 'Select PDF Files',
        filters: [
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile', 'multiSelections']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { cancelled: true, filePaths: [] };
      }

      return {
        success: true,
        filePaths: result.filePaths,
        fileNames: result.filePaths.map((p) => path.basename(p)),
      };
    }
  );

  // Delete a deck
  ipcMain.handle(
    'deck:delete',
    async (_event, { id }: { id: string }) => {
      return repo.delete(id);
    }
  );
}
