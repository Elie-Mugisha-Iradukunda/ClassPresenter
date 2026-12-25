import { ipcMain, dialog, app } from 'electron';
import Database from 'better-sqlite3';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';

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
        let fileType = 'pdf';

        try {
          if (fileExt === '.pdf') {
            const pdfBytes = fs.readFileSync(filePath);
            const pdfDoc = await PDFDocument.load(pdfBytes);
            totalSlides = pdfDoc.getPageCount();
            fileType = 'pdf';
          } else if (fileExt === '.pptx' || fileExt === '.ppt') {
            // For PPT/PPTX, count slides from XML
            const zip = require('adm-zip');
            const zipArchive = new zip(filePath);
            const slideEntries = zipArchive.getEntries().filter(
              (entry: any) => entry.entryName.startsWith('ppt/slides/slide') && entry.entryName.endsWith('.xml')
            );
            totalSlides = slideEntries.length;
            fileType = 'pptx';
          } else {
            totalSlides = 0;
            fileType = fileExt.replace('.', '');
          }
        } catch (err) {
          console.error(`Error reading file ${filePath}:`, err);
          totalSlides = 0;
          fileType = 'unknown';
        }

        // Copy file to the app's user data directory under ClassPresenter/cohorts/<cohortId>/
        const deckId = `deck-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const deckDestDir = path.join(app.getPath('userData'), 'ClassPresenter', 'cohorts', cohortId);
        fs.mkdirSync(deckDestDir, { recursive: true });
        const destFilePath = path.join(deckDestDir, fileName);
        fs.copyFileSync(filePath, destFilePath);

        const deck = await repo.create({
          id: deckId,
          cohortId,
          name: fileName,
          totalSlides,
          filePath: destFilePath,
          fileType: fileType as 'pdf' | 'pptx' | 'ppt',
        });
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
