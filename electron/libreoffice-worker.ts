import { execFile, type ChildProcess } from 'node:child_process';
import * as path from 'node:path';
import * as os from 'node:os';
import * as fs from 'node:fs';

/**
 * Platform-independent LibreOffice worker for document conversion.
 *
 * Converts PPT/PPTX files to PDF using LibreOffice headless mode.
 * Works on both Windows and Linux.
 *
 * ADR-003: LibreOffice in a separate worker process with timeouts and restart.
 */

/**
 * Possible LibreOffice executable paths per platform.
 * We try each in order; the first one that exists is used.
 *
 * Search order:
 *   1. Bundled with the app (electron-builder extraResources) — zero-config for users
 *   2. System installation (user manually installed LibreOffice)
 *   3. PATH lookup
 */
function findLibreOfficePath(): string | null {
  const platform = os.platform();

  const candidates: string[] = [];

  // --- 1. Bundled with the app (electron-builder extraResources) ---
  // In production, process.resourcesPath points to the app's resources dir.
  // In dev mode, we look relative to the project root.
  let bundledBase: string | null = null;

  if (process.resourcesPath) {
    // Production: resources are at <resourcesPath>/libreoffice/
    bundledBase = path.join(process.resourcesPath, 'libreoffice');
  } else {
    // Dev mode: look in project-root/resources/libreoffice/
    bundledBase = path.join(__dirname, '..', '..', 'resources', 'libreoffice');
  }

  if (bundledBase) {
    if (platform === 'win32') {
      // LibreOffice Portable puts soffice.exe in program/ subdirectory
      candidates.push(path.join(bundledBase, 'program', 'soffice.exe'));
      candidates.push(path.join(bundledBase, 'soffice.exe'));
    } else {
      candidates.push(path.join(bundledBase, 'program', 'soffice'));
      candidates.push(path.join(bundledBase, 'soffice'));
    }
  }

  // --- 2. System installation locations ---
  if (platform === 'win32') {
    candidates.push(
      'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
      'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    );
  } else if (platform === 'linux') {
    candidates.push(
      '/usr/bin/libreoffice',
      '/usr/bin/soffice',
      '/usr/local/bin/libreoffice',
      '/opt/libreoffice/program/soffice',
    );
  }

  // --- 3. PATH lookup ---
  candidates.push(platform === 'win32' ? 'soffice.exe' : 'soffice');

  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // Not found, try next candidate
    }
  }

  return null;
}

const LIBREOFFICE_PATH = findLibreOfficePath();

/**
 * Result of a conversion operation.
 */
export interface ConversionResult {
  success: boolean;
  outputPath?: string;
  error?: string;
}

/**
 * Convert a presentation file (PPT/PPTX) to PDF using LibreOffice headless.
 *
 * @param inputPath - Path to the source PPT/PPTX file
 * @param outputDir - Directory where the PDF should be written
 * @param timeoutMs - Maximum time to wait for conversion (default: 60000ms)
 * @returns ConversionResult with the output PDF path on success
 */
export function convertToPdf(
  inputPath: string,
  outputDir: string,
  timeoutMs: number = 60000,
): Promise<ConversionResult> {
  return new Promise((resolve) => {
    if (!LIBREOFFICE_PATH) {
      resolve({
        success: false,
        error:
          'LibreOffice not found on this system. Please install LibreOffice to convert PowerPoint files.',
      });
      return;
    }

    // Ensure output directory exists
    fs.mkdirSync(outputDir, { recursive: true });

    const inputExt = path.extname(inputPath).toLowerCase();
    const isPresentation = inputExt === '.ppt' || inputExt === '.pptx';

    if (!isPresentation) {
      resolve({
        success: false,
        error: `Unsupported file type: ${inputExt}. Only .ppt and .pptx can be converted.`,
      });
      return;
    }

    const outputFileName = path.basename(inputPath, path.extname(inputPath)) + '.pdf';
    const outputPath = path.join(outputDir, outputFileName);

    let process: ChildProcess | null = null;
    let timedOut = false;
    let resolved = false;

    const timeoutId = setTimeout(() => {
      timedOut = true;
      if (process) {
        try {
          process.kill('SIGKILL');
        } catch {
          // Ignore kill errors
        }
      }
      if (!resolved) {
        resolved = true;
        resolve({
          success: false,
          error: `Conversion timed out after ${timeoutMs}ms`,
        });
      }
    }, timeoutMs);

    try {
      process = execFile(
        LIBREOFFICE_PATH,
        [
          '--headless',
          '--convert-to',
          'pdf:writer_pdf_Export',
          '--outdir',
          outputDir,
          inputPath,
        ],
        { encoding: 'buffer' },
        (error, stdout, stderr) => {
          if (resolved) return;
          clearTimeout(timeoutId);

          if (timedOut) return;

          if (error) {
            resolved = true;
            resolve({
              success: false,
              error: `LibreOffice conversion failed: ${error.message}`,
            });
            return;
          }

          // Check if the output PDF was actually created
          try {
            fs.accessSync(outputPath, fs.constants.R_OK);
            resolved = true;
            resolve({ success: true, outputPath });
          } catch {
            resolved = true;
            resolve({
              success: false,
              error: `Conversion completed but output PDF not found at ${outputPath}`,
            });
          }
        }
      );
    } catch (error) {
      clearTimeout(timeoutId);
      if (!resolved) {
        resolved = true;
        resolve({
          success: false,
          error: `Failed to start LibreOffice: ${(error as Error).message}`,
        });
      }
    }
  });
}

/**
 * Check if LibreOffice is available on this system.
 */
export function isLibreOfficeAvailable(): boolean {
  return LIBREOFFICE_PATH !== null;
}

/**
 * Get the LibreOffice path (for diagnostics/logging).
 */
export function getLibreOfficePath(): string | null {
  return LIBREOFFICE_PATH;
}
