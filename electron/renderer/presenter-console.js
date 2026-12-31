import * as pdfjsLib from './pdf.js/pdf.mjs';

const params = new URLSearchParams(window.location.search);
const rawPath = params.get('filePath');
const deckId = params.get('deckId') || '';
const hasAudience = params.get('hasAudience') === '1';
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

const canvasCurrent = document.getElementById('canvas-current');
const canvasPrev = document.getElementById('canvas-prev');
const canvasNext = document.getElementById('canvas-next');
const currentBox = document.getElementById('current-box');
const prevCard = document.getElementById('prev-card');
const nextCard = document.getElementById('next-card');
const prevNumEl = document.getElementById('prev-num');
const nextNumEl = document.getElementById('next-num');
const prevEmptyEl = document.getElementById('prev-empty');
const nextEmptyEl = document.getElementById('next-empty');
const jumpInput = document.getElementById('jump-input');
const totalPagesEl = document.getElementById('total-pages');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnPause = document.getElementById('btn-pause');
const btnBlack = document.getElementById('btn-black');
const btnWhite = document.getElementById('btn-white');
const btnSwap = document.getElementById('btn-swap');
const btnEnd = document.getElementById('btn-end');
const blankTag = document.getElementById('blank-tag');
const roleBadge = document.getElementById('role-badge');
const elapsedTimerEl = document.getElementById('elapsed-timer');
const wallClockEl = document.getElementById('wall-clock');
const notesInput = document.getElementById('notes-input');
const notesSlideNumEl = document.getElementById('notes-slide-num');
const notesStatusEl = document.getElementById('notes-status');

pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.js/pdf.worker.mjs';

if (!hasAudience) {
  roleBadge.textContent = 'Practice Presenter View';
  roleBadge.classList.add('practice');
  btnSwap.style.display = 'none';
}

let pdfDoc = null;
let currentPage = 1;
let totalPages = 0;
let blankMode = null; // null | 'black' | 'white'
let isPaused = false;
let elapsedSeconds = 0;
let renderGeneration = 0;
let noteSaveTimer = null;

function formatElapsed(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function updateClock() {
  wallClockEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
updateClock();
setInterval(() => {
  updateClock();
  if (!isPaused && !blankMode) {
    elapsedSeconds += 1;
    elapsedTimerEl.textContent = formatElapsed(elapsedSeconds);
  }
}, 1000);

async function renderIntoCanvas(pageNum, canvas, maxW, maxH) {
  const page = await pdfDoc.getPage(pageNum);
  const dpr = window.devicePixelRatio || 1;
  const baseVp = page.getViewport({ scale: 1 });
  const fitScale = Math.min(maxW / baseVp.width, maxH / baseVp.height);
  const vp = page.getViewport({ scale: fitScale * dpr });

  canvas.style.width = `${Math.floor(baseVp.width * fitScale)}px`;
  canvas.style.height = `${Math.floor(baseVp.height * fitScale)}px`;
  canvas.width = Math.floor(vp.width);
  canvas.height = Math.floor(vp.height);

  await page.render({
    canvasContext: canvas.getContext('2d'),
    viewport: vp,
  }).promise;
}

async function loadNotes(pageNum) {
  notesSlideNumEl.textContent = String(pageNum);
  notesStatusEl.textContent = 'Loading…';
  if (!window.pdfAPI?.getSlideNote || !deckId) {
    notesInput.value = '';
    notesStatusEl.textContent = '';
    return;
  }
  try {
    const content = await window.pdfAPI.getSlideNote(deckId, pageNum);
    if (currentPage === pageNum) {
      notesInput.value = content || '';
      notesStatusEl.textContent = 'Saved locally';
    }
  } catch (err) {
    notesStatusEl.textContent = 'Could not load notes';
  }
}

async function saveNotesNow(pageNum, content) {
  if (!window.pdfAPI?.saveSlideNote || !deckId) return;
  try {
    await window.pdfAPI.saveSlideNote(deckId, pageNum, content);
    if (currentPage === pageNum) {
      notesStatusEl.textContent = 'Saved';
    }
  } catch {
    notesStatusEl.textContent = 'Save failed';
  }
}

notesInput.addEventListener('input', () => {
  const pageNum = currentPage;
  const text = notesInput.value;
  notesStatusEl.textContent = 'Saving…';
  if (noteSaveTimer) clearTimeout(noteSaveTimer);
  noteSaveTimer = setTimeout(() => {
    void saveNotesNow(pageNum, text);
  }, 400);
});

async function renderAllViews(pageNum, notifyMain = true) {
  if (!pdfDoc) return;
  const gen = ++renderGeneration;
  const clamped = Math.min(Math.max(1, pageNum), totalPages);
  currentPage = clamped;

  jumpInput.value = String(clamped);
  btnPrev.disabled = clamped <= 1;
  btnNext.disabled = clamped >= totalPages;

  if (notifyMain && window.pdfAPI) {
    window.pdfAPI.setCurrentSlide(clamped);
  }

  void loadNotes(clamped);

  const boxRect = currentBox.getBoundingClientRect();
  const mainW = Math.max(200, boxRect.width - 20);
  const mainH = Math.max(160, boxRect.height - 20);

  await renderIntoCanvas(clamped, canvasCurrent, mainW, mainH);
  if (gen !== renderGeneration) return;

  // Previous slide thumbnail
  if (clamped > 1) {
    prevCard.classList.remove('empty');
    prevNumEl.textContent = String(clamped - 1);
    prevEmptyEl.style.display = 'none';
    canvasPrev.style.display = 'block';
    const w = Math.max(120, prevCard.clientWidth - 20);
    await renderIntoCanvas(clamped - 1, canvasPrev, w, 112);
  } else {
    prevCard.classList.add('empty');
    prevNumEl.textContent = '—';
    prevEmptyEl.style.display = 'block';
    canvasPrev.style.display = 'none';
  }
  if (gen !== renderGeneration) return;

  // Next slide thumbnail
  if (clamped < totalPages) {
    nextCard.classList.remove('empty');
    nextNumEl.textContent = String(clamped + 1);
    nextEmptyEl.style.display = 'none';
    canvasNext.style.display = 'block';
    const w = Math.max(120, nextCard.clientWidth - 20);
    await renderIntoCanvas(clamped + 1, canvasNext, w, 112);
  } else {
    nextCard.classList.add('empty');
    nextNumEl.textContent = '—';
    nextEmptyEl.style.display = 'block';
    canvasNext.style.display = 'none';
  }
}

function renderBlankUi() {
  btnBlack.classList.toggle('active', blankMode === 'black');
  btnWhite.classList.toggle('active', blankMode === 'white');
  if (blankMode) {
    blankTag.textContent = blankMode === 'black' ? 'BLACKOUT ACTIVE' : 'WHITEOUT ACTIVE';
    blankTag.classList.add('show');
  } else {
    blankTag.classList.remove('show');
  }
}

function toggleBlank(mode) {
  blankMode = blankMode === mode ? null : mode;
  renderBlankUi();
  window.pdfAPI?.setBlankMode(blankMode);
}

function togglePause() {
  isPaused = !isPaused;
  btnPause.textContent = isPaused ? 'Resume Timer' : 'Pause Timer';
  btnPause.classList.toggle('warn', isPaused);
  window.pdfAPI?.setPaused(isPaused);
}

function prevPage() {
  if (currentPage <= 1) return;
  void renderAllViews(currentPage - 1, true);
}

function nextPage() {
  if (currentPage >= totalPages) return;
  void renderAllViews(currentPage + 1, true);
}

btnPrev.addEventListener('click', prevPage);
btnNext.addEventListener('click', nextPage);
prevCard.addEventListener('click', () => {
  if (currentPage > 1) prevPage();
});
nextCard.addEventListener('click', () => {
  if (currentPage < totalPages) nextPage();
});
btnPause.addEventListener('click', togglePause);
btnBlack.addEventListener('click', () => toggleBlank('black'));
btnWhite.addEventListener('click', () => toggleBlank('white'));
btnSwap.addEventListener('click', () => window.pdfAPI?.swapScreens());
btnEnd.addEventListener('click', () => window.pdfAPI?.endPresentation());

jumpInput.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    const val = Number.parseInt(jumpInput.value, 10);
    if (Number.isFinite(val) && val >= 1 && val <= totalPages) {
      void renderAllViews(val, true);
    } else {
      jumpInput.value = String(currentPage);
    }
    jumpInput.blur();
  }
});

document.addEventListener('keydown', (e) => {
  const tag = e.target?.tagName;
  if (tag === 'TEXTAREA' || tag === 'INPUT') {
    if (e.key === 'Escape') e.target.blur();
    return;
  }
  if (e.key === 'Escape') {
    window.pdfAPI?.endPresentation();
    return;
  }
  if (e.key === 'b' || e.key === 'B') {
    e.preventDefault();
    toggleBlank('black');
    return;
  }
  if (e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    toggleBlank('white');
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
    if (totalPages > 0) void renderAllViews(1, true);
  } else if (e.key === 'End') {
    e.preventDefault();
    if (totalPages > 0) void renderAllViews(totalPages, true);
  }
});

if (window.pdfAPI?.onGoToSlide) {
  window.pdfAPI.onGoToSlide((slideNumber) => {
    void renderAllViews(slideNumber, false);
  });
}

// Keep the console's blank indicator in sync when the projector window initiates a blank
if (window.pdfAPI?.onBlankMode) {
  window.pdfAPI.onBlankMode((mode) => {
    blankMode = mode;
    renderBlankUi();
  });
}

window.addEventListener('resize', () => {
  if (pdfDoc) void renderAllViews(currentPage, false);
});

async function loadPdf() {
  try {
    pdfDoc = await pdfjsLib.getDocument({ url: pdfPath }).promise;
    totalPages = pdfDoc.numPages;
    totalPagesEl.textContent = String(totalPages);
    const startPage = Math.min(Math.max(1, initialSlide), totalPages);
    await renderAllViews(startPage, false);
  } catch (err) {
    console.error('[presenter-console] Failed to load PDF:', err);
  }
}

if (pdfPath) {
  void loadPdf();
}
