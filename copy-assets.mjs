import { mkdirSync, copyFileSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const src = join(root, 'electron', 'renderer');
const dst = join(root, 'dist-electron', 'electron', 'renderer');

mkdirSync(dst, { recursive: true });

// Copy HTML
copyFileSync(join(src, 'pdf-presenter.html'), join(dst, 'pdf-presenter.html'));
// Copy JS
copyFileSync(join(src, 'pdf-presenter.js'), join(dst, 'pdf-presenter.js'));
// Copy pdf.worker.js
copyFileSync(join(src, 'pdf.worker.js'), join(dst, 'pdf.worker.js'));

// Copy pdf.js directory (pdf.mjs + pdf.worker.mjs)
const pdfJsSrc = join(src, 'pdf.js');
const pdfJsDst = join(dst, 'pdf.js');
if (existsSync(pdfJsSrc)) {
  cpSync(pdfJsSrc, pdfJsDst, { recursive: true });
}

console.log('✓ Copied PDF presenter assets to dist-electron/electron/renderer/');
