import { mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Helps set up LibreOffice binaries for bundling with the ClassPresenter installer.
 *
 * This script does NOT auto-download LibreOffice (MSI/tar.gz extraction is
 * platform-specific and fragile). Instead, it:
 *   1. Creates the resources/libreoffice/ directory
 *   2. Tells you exactly where to download LibreOffice for your platform
 *   3. Explains how to extract it into the right folder
 *
 * Run: node scripts/download-libreoffice.mjs
 *
 * License: LibreOffice is MPL 2.0 — compatible with our zero-cost open-source rule.
 */

const PLATFORM = process.platform;
const ROOT = process.cwd();
const LIBREOFFICE_DIR = join(ROOT, 'resources', 'libreoffice');

function log(msg) {
  console.log(`[download-libreoffice] ${msg}`);
}

function error(msg) {
  console.error(`[download-libreoffice] ERROR: ${msg}`);
  process.exit(1);
}

async function main() {
  log(`Platform: ${PLATFORM}`);
  log(`Target directory: ${LIBREOFFICE_DIR}`);

  mkdirSync(LIBREOFFICE_DIR, { recursive: true });

  // Check if we already have LibreOffice extracted
  // Check if LibreOffice is present (directly or in program/ subdirectory)
  const directSofficePath = join(
    LIBREOFFICE_DIR,
    PLATFORM === 'win32' ? 'soffice.exe' : 'soffice'
  );
  const programSofficePath = join(
    LIBREOFFICE_DIR,
    'program',
    PLATFORM === 'win32' ? 'soffice.exe' : 'soffice'
  );

  const sofficePath = existsSync(directSofficePath)
    ? directSofficePath
    : existsSync(programSofficePath)
      ? programSofficePath
      : null;

  if (sofficePath) {
    log(`\n✓ LibreOffice already present at: ${sofficePath}`);
    log('\nNext step: run "npm run build" to package with LibreOffice bundled.');
    return;
  }

  log('\n=== Manual LibreOffice Setup Required ===');
  log('');
  log('ClassPresenter bundles LibreOffice so users never need to install it.');
  log('Please download and extract LibreOffice manually:');
  log('');

  if (PLATFORM === 'win32') {
    log('Windows:');
    log('  1. Go to: https://www.libreoffice.org/download/download/');
    log('  2. Download "LibreOffice 24.8" for Windows (x86-64)');
    log('     OR use LibreOffice Portable from: https://portableapps.com/apps/office/libreoffice_portable');
    log('  3. Extract the program files into:');
    log(`     ${LIBREOFFICE_DIR}`);
    log('  4. Ensure "program/soffice.exe" exists (LibreOffice Portable puts it there).');
  } else if (PLATFORM === 'linux') {
    log('Linux:');
    log('  1. Go to: https://www.libreoffice.org/download/download/');
    log('  2. Download "LibreOffice 24.8" for Linux (x86-64) .tar.gz');
    log(`  3. Extract into: ${LIBREOFFICE_DIR}`);
    log('  4. Ensure "soffice" is directly in that folder.');
  } else {
    error(`Unsupported platform: ${PLATFORM}. Supported: win32, linux.`);
  }

  log('');
  log('After extracting, re-run: npm run download:libreoffice');
  log('Then run: npm run build');

  // Verify after instructions
  if (existsSync(sofficePath)) {
    log(`\n✓ LibreOffice ready at: ${sofficePath}`);
  } else {
    log(`\n⚠ Waiting for you to add LibreOffice to: ${LIBREOFFICE_DIR}`);
    log('The app will still work for PDFs; PPT/PPTX import needs LibreOffice.');
  }
}

main().catch((err) => {
  error(err.message);
});
