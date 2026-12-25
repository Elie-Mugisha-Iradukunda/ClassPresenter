import * as pdfjsLib from './pdf.js/pdf.mjs';

const pdfPath = new URLSearchParams(window.location.search).get('filePath');
const deckId = new URLSearchParams(window.location.search).get('deckId');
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
  pdfDoc = await loadingTask.promise;
  totalPages = pdfDoc.numPages;
  totalPagesEl.textContent = totalPages;
  currentPage = 1;
  await renderPage(currentPage);
}

async function renderPage(num) {
  if (isRendering) return;
  isRendering = true;

  const page = await pdfDoc.getPage(num);
  const viewport = page.getViewport({ scale: 1 });
  const scale = Math.min(
    window.innerWidth / viewport.width,
    window.innerHeight / viewport.height
  ) * 0.95;
  const scaledViewport = page.getViewport({ scale });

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
