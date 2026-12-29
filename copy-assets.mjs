import { mkdirSync, copyFileSync, cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const src = join(root, 'electron', 'renderer');
const dst = join(root, 'dist-electron', 'electron', 'renderer');

mkdirSync(dst, { recursive: true });

// Copy standalone fullscreen PDF presenter & dual-screen presenter console
for (const file of [
  'pdf-presenter.html',
  'pdf-presenter.js',
  'presenter-console.html',
  'presenter-console.js',
]) {
  copyFileSync(join(src, file), join(dst, file));
}

// Copy vendored pdf.js directory (pdf.mjs + pdf.worker.mjs)
const pdfJsSrc = join(src, 'pdf.js');
const pdfJsDst = join(dst, 'pdf.js');
if (existsSync(pdfJsSrc)) {
  cpSync(pdfJsSrc, pdfJsDst, { recursive: true });
}

console.log('✓ Copied PDF presenter & console assets to dist-electron/electron/renderer/');
