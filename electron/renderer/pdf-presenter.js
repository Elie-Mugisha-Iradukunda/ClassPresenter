import * as pdfjsLib from './pdf.js/pdf.mjs';

const params = new URLSearchParams(window.location.search);
const rawPath = params.get('filePath');
const initialSlideParam = Number.parseInt(params.get('initialSlide') || '1', 10);
const initialSlide = Number.isFinite(initialSlideParam) && initialSlideParam >= 1 ? initialSlideParam : 1;

// Convert a Windows filesystem path to a file:// URL that pdf.js can load.
function toFileUrl(pathStr) {
  if (!pathStr) return pathStr;
  if (pathStr.startsWith('file://') || pathStr.startsWith('http://') || pathStr.startsWith('https://')) {
    return pathStr;
  }
  const normalized = pathStr.replace(/\\/g, '/');
  if (/^[a-zA-Z]:[\/\\]/.test(normalized)) {
    return 'file:///' + normalized;
  }
  return 'file:///' + normalized;
}

const pdfPath = toFileUrl(rawPath);
const pdfCanvas = document.getElementById('pdf-canvas');
const currentPageEl = document.getElementById('current-page');
const totalPagesEl = document.getElementById('total-pages');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');

let pdfDoc = null;
let currentPage = 1;
let totalPages = 0;
let isRendering = false;
let pendingPage = null;

// Initialize pdf.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.js/pdf.worker.mjs';

function showLoadError(message, fileUrl) {
  document.body.textContent = '';

  const container = document.createElement('div');
  container.style.cssText =
    'display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;color:#fff;font-family:sans-serif;text-align:center;padding:20px;';

  const heading = document.createElement('h2');
  heading.textContent = 'Failed to Load PDF';

  const errP = document.createElement('p');
  errP.style.cssText = 'color:#ff6b6b;margin:10px 0;';
  errP.textContent = message;

  const fileP = document.createElement('p');
  fileP.style.cssText = 'color:#888;margin-bottom:16px;';
  fileP.textContent = `File: ${fileUrl || '(unknown)'}`;

  const closeBtn = document.createElement('button');
  closeBtn.textContent = 'Close';
  closeBtn.style.cssText =
    'padding:10px 20px;background:#3b82f6;color:#fff;border:none;border-radius:6px;cursor:pointer;';
  closeBtn.addEventListener('click', () => window.close());

  container.append(heading, errP, fileP, closeBtn);
  document.body.appendChild(container);
}

async function loadPdf(url) {
  const loadingTask = pdfjsLib.getDocument({ url });
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    console.error('Failed to load PDF:', err);
    showLoadError(err?.message || String(err), url);
    return;
  }
  totalPages = pdfDoc.numPages;
  totalPagesEl.textContent = String(totalPages);
  currentPage = Math.min(Math.max(1, initialSlide), totalPages);
  await renderPage(currentPage);
}

async function renderPage(num) {
  if (!pdfDoc) return;
  if (isRendering) {
    pendingPage = num;
    return;
  }
  isRendering = true;

  try {
    const page = await pdfDoc.getPage(num);
    const devicePixelRatio = window.devicePixelRatio || 1;
    const baseViewport = page.getViewport({ scale: 1 });
    const fitScale = Math.min(
      window.innerWidth / baseViewport.width,
      window.innerHeight / baseViewport.height
    );
    const renderScale = fitScale * devicePixelRatio;
    const scaledViewport = page.getViewport({ scale: renderScale });

    pdfCanvas.style.width = `${baseViewport.width * fitScale}px`;
    pdfCanvas.style.height = `${baseViewport.height * fitScale}px`;
    pdfCanvas.height = scaledViewport.height;
    pdfCanvas.width = scaledViewport.width;

    const renderContext = {
      canvasContext: pdfCanvas.getContext('2d'),
      viewport: scaledViewport,
    };
    await page.render(renderContext).promise;

    currentPage = num;
    currentPageEl.textContent = String(currentPage);

    if (window.pdfAPI) {
      window.pdfAPI.setCurrentSlide(currentPage);
    }
  } finally {
    isRendering = false;
    if (pendingPage !== null && pendingPage !== currentPage) {
      const next = pendingPage;
      pendingPage = null;
      await renderPage(next);
    } else {
      pendingPage = null;
    }
  }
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
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
    e.preventDefault();
    nextPage();
  } else if (e.key === 'Home') {
    e.preventDefault();
    if (totalPages > 0) renderPage(1);
  } else if (e.key === 'End') {
    e.preventDefault();
    if (totalPages > 0) renderPage(totalPages);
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
} else {
  showLoadError('No PDF file path provided.', '');
}

// Notify when window closes so main process flushes the final timing event
window.addEventListener('beforeunload', () => {
  if (window.pdfAPI) {
    window.pdfAPI.presentationClosed();
  }
});
