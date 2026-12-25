import { ipcMain, BrowserWindow, dialog, type WebContents } from 'electron';
import Database from 'better-sqlite3';
import * as path from 'path';
import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';

// Tracks active presentation windows so slide navigation state lives per window.
interface PresentationWindowState {
  filePath: string;
  deckId: string;
  currentSlide: number;
}

const presentationWindows = new Map<number, PresentationWindowState>();

function getWindowState(contents: WebContents): PresentationWindowState | undefined {
  return presentationWindows.get(contents.id);
}

export function registerPdfIpcHandlers(db: Database.Database): void {
  // Open file dialog to select a PDF file
  ipcMain.handle(
    'pdf:select-file',
    async () => {
      const result = await dialog.showOpenDialog({
        title: 'Select PDF File to Present',
        filters: [
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { cancelled: true };
      }

      const filePath = result.filePaths[0];
      const fileName = path.basename(filePath);

      // Get page count from PDF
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
        totalSlides
      };
    }
  );

  // Open a PDF in a new full-screen presentation window
  ipcMain.handle(
    'pdf:open-presentation',
    async (_event, { filePath, deckId }: { filePath: string; deckId: string }) => {
      const pdfWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        frame: false,
        fullscreen: true,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          preload: path.join(__dirname, '..', 'renderer', 'preload.js')
        }
      });

      // Track this window's presentation state
      const webContentsId = pdfWindow.webContents.id;
      presentationWindows.set(webContentsId, {
        filePath,
        deckId,
        currentSlide: 1,
      });

      await pdfWindow.loadFile(path.join(__dirname, '..', 'renderer', 'pdf-presenter.html'), {
        query: { filePath, deckId }
      });

      pdfWindow.on('closed', () => {
        presentationWindows.delete(webContentsId);
      });

      return { success: true, windowId: pdfWindow.id };
    }
  );

  // Present a file standalone (no cohort, no deck, no tracking)
  // Opens a file dialog, then launches the presentation window.
  ipcMain.handle(
    'pdf:present-file',
    async () => {
      const result = await dialog.showOpenDialog({
        title: 'Select File to Present',
        filters: [
          { name: 'PDF Files', extensions: ['pdf'] },
          { name: 'PowerPoint Files', extensions: ['pptx', 'ppt'] },
          { name: 'All Files', extensions: ['*'] }
        ],
        properties: ['openFile']
      });

      if (result.canceled || result.filePaths.length === 0) {
        return { cancelled: true };
      }

      const filePath = result.filePaths[0];
      const fileName = path.basename(filePath);

      // Get page count for display
      let totalSlides = 0;
      try {
        if (fileName.toLowerCase().endsWith('.pdf')) {
          const pdfBytes = fs.readFileSync(filePath);
          const pdfDoc = await PDFDocument.load(pdfBytes);
          totalSlides = pdfDoc.getPageCount();
        } else {
          const zip = require('adm-zip');
          const zipArchive = new zip(filePath);
          const slideEntries = zipArchive.getEntries().filter(
            (entry: any) =>
              entry.entryName.startsWith('ppt/slides/slide') &&
              entry.entryName.endsWith('.xml')
          );
          totalSlides = slideEntries.length;
        }
      } catch (err) {
        console.error(`Error reading file ${filePath}:`, err);
        totalSlides = 0;
      }

      const deckId = `standalone-${path.basename(filePath, path.extname(filePath))}`;

      const pdfWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        frame: false,
        fullscreen: true,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          preload: path.join(__dirname, '..', 'renderer', 'preload.js')
        }
      });

      const webContentsId = pdfWindow.webContents.id;
      presentationWindows.set(webContentsId, {
        filePath,
        deckId,
        currentSlide: 1,
      });

      await pdfWindow.loadFile(path.join(__dirname, '..', 'renderer', 'pdf-presenter.html'), {
        query: { filePath, deckId }
      });

      pdfWindow.on('closed', () => {
        presentationWindows.delete(webContentsId);
      });

      return {
        success: true,
        windowId: pdfWindow.id,
        fileName,
        totalSlides
      };
    }
  );

  // Get the current slide for the window that sent the message
  ipcMain.handle(
    'pdf:get-current-slide',
    (event) => {
      const state = getWindowState(event.sender);
      return state ? state.currentSlide : 1;
    }
  );

  // Set the current slide for the window that sent the message
  ipcMain.on(
    'pdf:set-current-slide',
    (event, slideNumber: number) => {
      const state = getWindowState(event.sender);
      if (state) {
        state.currentSlide = slideNumber;
      }
    }
  );

  // Navigate to a slide (sender-notified, recorded for the window)
  ipcMain.on(
    'pdf:navigate-to-slide',
    (event, slideNumber: number) => {
      const state = getWindowState(event.sender);
      if (state) {
        state.currentSlide = slideNumber;
      }
    }
  );

  // Clean up tracking when a presentation window reports it is closing
  ipcMain.on(
    'pdf:presentation-closed',
    (event) => {
      presentationWindows.delete(event.sender.id);
    }
  );
}
