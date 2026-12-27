import * as pdfjsLib from './pdf.js/pdf.mjs';

const rawPath = new URLSearchParams(window.location.search).get('filePath');
const deckId = new URLSearchParams(window.location.search).get('deckId');

console.log('[pdf-presenter] Raw filePath from URL:', rawPath);

// Convert a Windows filesystem path to a file:// URL that pdf.js can load.
// pdf.js expects a URL, not a raw path like "C:\Users\...\file.pdf".
function toFileUrl(pathStr) {
  if (!pathStr) return pathStr;
  // Already a URL?
  if (pathStr.startsWith('file://') || pathStr.startsWith('http://') || pathStr.startsWith('https://')) {
    return pathStr;
  }
  // Normalize backslashes to forward slashes
  const normalized = pathStr.replace(/\\/g, '/');
  // Windows absolute path: "C:/Users/..." -> "file:///C:/Users/..."
  if (/^[a-zA-Z]:[\/\\]/.test(normalized)) {
    return 'file:///' + normalized;
  }
  // Relative or other: prefix with file://
  return 'file:///' + normalized;
}

const pdfPath = toFileUrl(rawPath);
console.log('[pdf-presenter] Resolved pdf.js URL:', pdfPath);
const pdfCanvas = document.getElementById('pdf-canvas');
const currentPageEl = document.getElementById('current-page');
const totalPagesEl = document.getElementById('total-pages');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');

let pdfDoc = null;
let currentPage = 1;
let totalPages = 0;
let isRendering = false;

// Initialize pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.js/pdf.worker.mjs';

async function loadPdf(url) {
  const loadingTask = pdfjsLib.getDocument({ url });
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    console.error('Failed to load PDF:', err);
    document.body.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; color: #fff; font-family: sans-serif; text-align: center; padding: 20px;">
        <h2>Failed to Load PDF</h2>
        <p style="color: #ff6b6b; margin: 10px 0;">${err.message}</p>
        <p style="color: #888;">File: ${url}</p>
        <button onclick="window.close()" style="padding: 10px 20px; background: #3b82f6; color: #fff; border: none; border-radius: 6px; cursor: pointer;">Close</button>
      </div>
    `;
    return;
  }
  totalPages = pdfDoc.numPages;
  totalPagesEl.textContent = totalPages;
  currentPage = 1;
  await renderPage(currentPage);
}

async function renderPage(num) {
  if (isRendering) return;
  isRendering = true;

  const page = await pdfDoc.getPage(num);

  const devicePixelRatio = window.devicePixelRatio || 1;

  // Base viewport at 1x to determine the page's natural dimensions (in CSS pixels)
  const baseViewport = page.getViewport({ scale: 1 });

  // Calculate the scale needed to fit the page within the window (CSS pixels)
  const fitScale = Math.min(
    window.innerWidth / baseViewport.width,
    window.innerHeight / baseViewport.height
  );

  // Render scale = fit scale * devicePixelRatio for crisp text on high-DPI screens
  const renderScale = fitScale * devicePixelRatio;
  const scaledViewport = page.getViewport({ scale: renderScale });

  // CSS display size — fits the page within the window
  pdfCanvas.style.width = `${baseViewport.width * fitScale}px`;
  pdfCanvas.style.height = `${baseViewport.height * fitScale}px`;

  // Canvas backing store size — crisp rendering at devicePixelRatio
  pdfCanvas.height = scaledViewport.height;
  pdfCanvas.width = scaledViewport.width;

  const renderContext = {
    canvasContext: pdfCanvas.getContext('2d'),
    viewport: scaledViewport
  };
  await page.render(renderContext).promise;

  currentPage = num;
  currentPageEl.textContent = currentPage;

  // Notify main process of slide change
  if (window.pdfAPI) {
    window.pdfAPI.setCurrentSlide(currentPage);
  }

  isRendering = false;
}

function prevPage() {
  if (currentPage <= 1) return;
  renderPage(currentPage - 1);
}

function nextPage() {
  if (currentPage >= totalPages) return;
  renderPage(currentPage + 1);
}

// Keyboard navigation
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    prevPage();
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
    e.preventDefault();
    nextPage();
  } else if (e.key === 'Escape') {
    window.close();
  }
});

// Button clicks
btnPrev.addEventListener('click', prevPage);
btnNext.addEventListener('click', nextPage);

// Window resize
window.addEventListener('resize', () => {
  if (pdfDoc) {
    renderPage(currentPage);
  }
});

// Load PDF
if (pdfPath) {
  loadPdf(pdfPath);
}

// Notify when window closes
window.addEventListener('beforeunload', () => {
  if (window.pdfAPI) {
    window.pdfAPI.presentationClosed();
  }
});
