import { ipcMain, dialog, app } from 'electron';
import Database from 'better-sqlite3';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import { convertToPdf, isLibreOfficeAvailable } from '../libreoffice-worker';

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
    async (_event, { id, name, totalSlides, cohortId, filePath, fileType }: { id: string; name: string; totalSlides: number; cohortId: string; filePath: string; fileType: 'pdf' | 'pptx' | 'ppt' }) => {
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

  // NEW: Import file as a deck - opens file dialog, reads page count, creates deck
  ipcMain.handle(
    'deck:import-file',
    async (_event, cohortId: string) => {
      const result = await dialog.showOpenDialog({
        title: 'Select Course Material',
        filters: [
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'PowerPoint Files', extensions: ['pptx', 'ppt'] },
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
        const fileExt = path.extname(filePath).toLowerCase();
        let totalSlides = 0;
        let presentationFilePath: string;
        let fileType: 'pdf' | 'pptx' | 'ppt' = 'pdf';

        try {
          if (fileExt === '.pdf') {
            // PDF files: use directly, no conversion needed
            const pdfBytes = fs.readFileSync(filePath);
            const pdfDoc = await PDFDocument.load(pdfBytes);
            totalSlides = pdfDoc.getPageCount();
            presentationFilePath = filePath;
            fileType = 'pdf';
          } else if (fileExt === '.pptx' || fileExt === '.ppt') {
            // PowerPoint files: convert to PDF via LibreOffice (ADR-003)
            if (!isLibreOfficeAvailable()) {
              throw new Error(
                'LibreOffice is not installed. Please install LibreOffice to import PowerPoint files.',
              );
            }

            // Copy original PPT/PPTX to cohort folder for reference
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
            const originalDestPath = path.join(deckDestDir, fileName);
            fs.copyFileSync(filePath, originalDestPath);

            // Convert PPT/PPTX to PDF using LibreOffice worker
            const conversion = await convertToPdf(
              originalDestPath,
              deckDestDir,
              120000, // 2 minute timeout for conversion
            );

            if (!conversion.success || !conversion.outputPath) {
              throw new Error(
                conversion.error || 'Failed to convert PowerPoint to PDF',
              );
            }

            // Count pages from the converted PDF
            const pdfBytes = fs.readFileSync(conversion.outputPath);
            const pdfDoc = await PDFDocument.load(pdfBytes);
            totalSlides = pdfDoc.getPageCount();

            presentationFilePath = conversion.outputPath;
            fileType = 'pdf'; // We present the converted PDF
          } else {
            throw new Error(`Unsupported file type: ${fileExt}`);
          }
        } catch (err) {
          console.error(`Error processing file ${filePath}:`, err);
          totalSlides = 0;
          fileType = 'pdf';
          presentationFilePath = filePath;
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

        // If we haven't copied the file yet (PDF case), copy it now
        if (fileExt === '.pdf' || !fs.existsSync(presentationFilePath)) {
          const destFilePath = path.join(deckDestDir, fileName);
          if (!fs.existsSync(destFilePath)) {
            fs.copyFileSync(filePath, destFilePath);
          }
          presentationFilePath = path.join(deckDestDir, fileName);
        }

        const outboxId = `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        atomic((database) => {
          repo.create({
            id: deckId,
            cohortId,
            name: fileName,
            totalSlides,
            filePath: presentationFilePath,
            fileType,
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
              fileType,
            }),
          });
        });
        const deck = {
          id: deckId,
          cohortId,
          name: fileName,
          totalSlides,
          filePath: presentationFilePath,
          fileType,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        importedDecks.push(deck);
      }

      return { success: true, decks: importedDecks };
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
