import * as pdfjsLib from './pdf.js/pdf.mjs';

const params = new URLSearchParams(window.location.search);
const rawPath = params.get('filePath');
const role = params.get('role') || 'single'; // 'single' | 'audience'
const isAudienceOnly = role === 'audience';
const initialSlideParam = Number.parseInt(params.get('initialSlide') || '1', 10);
const initialSlide = Number.isFinite(initialSlideParam) && initialSlideParam >= 1 ? initialSlideParam : 1;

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
const pageInfoEl = document.getElementById('page-info');
const currentPageEl = document.getElementById('current-page');
const pageJumpInput = document.getElementById('page-jump-input');
const totalPagesEl = document.getElementById('total-pages');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnBlack = document.getElementById('btn-black');
const btnWhite = document.getElementById('btn-white');
const btnHide = document.getElementById('btn-hide');
const btnExit = document.getElementById('btn-exit');
const blankOverlay = document.getElementById('blank-overlay');
const toastEl = document.getElementById('toast');

let pdfDoc = null;
let currentPage = 1;
let totalPages = 0;
let isRendering = false;
let pendingPage = null;
let blankMode = null; // null | 'black' | 'white'
let toastTimer = null;

pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.js/pdf.worker.mjs';

function showToast(msg, durationMs = 2800) {
  if (isAudienceOnly) return; // Never flash UI chrome on the projector during dual-screen mode
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, durationMs);
}

function toggleHud() {
  if (isAudienceOnly) return;
  document.body.classList.toggle('hud-hidden');
}

function applyBlankMode(mode) {
  blankMode = mode;
  blankOverlay.className = blankMode || '';
  btnBlack.classList.toggle('active', blankMode === 'black');
  btnWhite.classList.toggle('active', blankMode === 'white');
}

function toggleBlankMode(mode) {
  const next = blankMode === mode ? null : mode;
  applyBlankMode(next);
  if (window.pdfAPI?.setBlankMode) {
    window.pdfAPI.setBlankMode(next);
  }
  if (next) {
    showToast(next === 'black' ? 'Screen blanked (B to resume)' : 'White screen (W to resume)');
  }
}

function openJumpInput() {
  if (totalPages === 0 || isAudienceOnly) return;
  document.body.classList.remove('hud-hidden');
  currentPageEl.style.display = 'none';
  pageJumpInput.style.display = 'inline-block';
  pageJumpInput.value = String(currentPage);
  pageJumpInput.focus();
  pageJumpInput.select();
}

function closeJumpInput(commit) {
  if (pageJumpInput.style.display !== 'inline-block') return;
  const val = Number.parseInt(pageJumpInput.value, 10);
  pageJumpInput.style.display = 'none';
  currentPageEl.style.display = 'inline';
  if (commit && Number.isFinite(val) && val >= 1 && val <= totalPages) {
    renderPage(val, true);
  }
}

function showLoadError(message, fileUrl) {
  document.body.classList.remove('hud-hidden');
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
    'padding:10px 20px;background:#0284c7;color:#fff;border:none;border-radius:6px;cursor:pointer;';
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
  await renderPage(currentPage, false);

  if (!isAudienceOnly) {
    const resumeMsg = currentPage > 1 ? `Resumed at slide ${currentPage} • ` : '';
    showToast(`${resumeMsg}Press C for controls • Esc to exit`, 3200);
  }
}

async function renderPage(num, notifyMain = true) {
  if (!pdfDoc) return;
  const clamped = Math.min(Math.max(1, num), totalPages);
  if (isRendering) {
    pendingPage = { num: clamped, notifyMain };
    return;
  }
  isRendering = true;

  try {
    const page = await pdfDoc.getPage(clamped);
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

    await page.render({
      canvasContext: pdfCanvas.getContext('2d'),
      viewport: scaledViewport,
    }).promise;

    currentPage = clamped;
    currentPageEl.textContent = String(currentPage);

    if (notifyMain && window.pdfAPI) {
      window.pdfAPI.setCurrentSlide(currentPage);
    }
  } finally {
    isRendering = false;
    if (pendingPage !== null) {
      const next = pendingPage;
      pendingPage = null;
      await renderPage(next.num, next.notifyMain);
    }
  }
}

function prevPage() {
  if (blankMode) toggleBlankMode(blankMode);
  if (currentPage <= 1) return;
  renderPage(currentPage - 1, true);
}

function nextPage() {
  if (blankMode) toggleBlankMode(blankMode);
  if (currentPage >= totalPages) return;
  renderPage(currentPage + 1, true);
}

// Listen for remote commands from Presenter Console
if (window.pdfAPI?.onGoToSlide) {
  window.pdfAPI.onGoToSlide((slideNumber) => {
    renderPage(slideNumber, false);
  });
}
if (window.pdfAPI?.onBlankMode) {
  window.pdfAPI.onBlankMode((mode) => {
    applyBlankMode(mode);
  });
}

pageInfoEl.addEventListener('click', openJumpInput);
pageJumpInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') closeJumpInput(true);
  if (e.key === 'Escape') closeJumpInput(false);
});
pageJumpInput.addEventListener('blur', () => closeJumpInput(false));

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (pageJumpInput.style.display === 'inline-block') {
      closeJumpInput(false);
    } else if (blankMode) {
      toggleBlankMode(blankMode);
    } else {
      window.close();
    }
    return;
  }
  if (e.key === 'c' || e.key === 'C' || e.key === 'h' || e.key === 'H') {
    e.preventDefault();
    toggleHud();
    return;
  }
  if (e.key === 'b' || e.key === 'B') {
    e.preventDefault();
    toggleBlankMode('black');
    return;
  }
  if (e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    toggleBlankMode('white');
    return;
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    prevPage();
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'PageDown') {
    e.preventDefault();
    nextPage();
  } else if (e.key === 'Home') {
    e.preventDefault();
    if (totalPages > 0) renderPage(1, true);
  } else if (e.key === 'End') {
    e.preventDefault();
    if (totalPages > 0) renderPage(totalPages, true);
  }
});

btnPrev.addEventListener('click', prevPage);
btnNext.addEventListener('click', nextPage);
btnBlack.addEventListener('click', () => toggleBlankMode('black'));
btnWhite.addEventListener('click', () => toggleBlankMode('white'));
btnHide.addEventListener('click', () => document.body.classList.add('hud-hidden'));
btnExit.addEventListener('click', () => window.close());

window.addEventListener('resize', () => {
  if (pdfDoc) renderPage(currentPage, false);
});

if (pdfPath) {
  loadPdf(pdfPath);
} else {
  showLoadError('No PDF file path provided.', '');
}

window.addEventListener('beforeunload', () => {
  if (window.pdfAPI) {
    window.pdfAPI.presentationClosed();
  }
});
