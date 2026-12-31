import { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { PdfHighlight, PdfHighlightRect } from '../../../types/electron-api';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { PdfPageView } from './PdfPageView';
import { PresentationModeModal } from '../presenter/PresentationModeModal';
import type { PresentationWindowMode } from '../../../types/electron-api';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  CursorIcon,
  ExternalWindowIcon,
  FullscreenIcon,
  HighlighterIcon,
  TrashIcon,
} from '../common/Icons';
import { HelpTip } from '../common/HelpTip';
import { useT } from '../../../i18n/LanguageProvider';
import type { TranslationKey } from '../../../i18n';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

const IDLE_THRESHOLD_MS = 10 * 60 * 1000; // 10 min break cap
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
const HIGHLIGHT_COLORS: Array<{ hex: string; labelKey: TranslationKey }> = [
  { hex: '#fef08a', labelKey: 'highlight.yellow' },
  { hex: '#bbf7d0', labelKey: 'highlight.green' },
  { hex: '#bae6fd', labelKey: 'highlight.blue' },
  { hex: '#fbcfe8', labelKey: 'highlight.pink' },
];

type ZoomMode = 'fit-width' | 'fit-page' | 'custom';
type ViewMode = 'scroll' | 'single';
type ToolMode = 'select' | 'highlight';

interface PresentationTabProps {
  deckId: string;
  deckName: string;
  cohortId: string | null;
  standaloneFilePath?: string;
  onClose: () => void;
  onEnterFullscreen: (
    deckId: string,
    deckName: string,
    filePath: string,
    cohortId?: string | null,
    options?: { mode?: PresentationWindowMode; displayId?: number }
  ) => void;
}

export function PresentationTab({
  deckId,
  deckName,
  cohortId,
  standaloneFilePath,
  onClose,
  onEnterFullscreen,
}: PresentationTabProps) {
  const { t } = useT();
  const [deck, setDeck] = useState<Deck | null>(null);
  const [filePath, setFilePath] = useState('');
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [pageSizes, setPageSizes] = useState<Array<{ width: number; height: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [totalPages, setTotalPages] = useState(0);

  const [viewMode, setViewMode] = useState<ViewMode>('scroll');
  const [toolMode, setToolMode] = useState<ToolMode>('select');
  const [highlightColor, setHighlightColor] = useState(HIGHLIGHT_COLORS[0].hex);
  const [highlights, setHighlights] = useState<PdfHighlight[]>([]);
  const [showHighlightsPanel, setShowHighlightsPanel] = useState(false);

  const [zoomMode, setZoomMode] = useState<ZoomMode>('fit-width');
  const [zoomScale, setZoomScale] = useState(1.25);
  const [containerSize, setContainerSize] = useState({ width: 900, height: 640 });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showModePicker, setShowModePicker] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const pageElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const visibilityRatiosRef = useRef<Map<number, number>>(new Map());
  const currentPageRef = useRef(1);
  const isPausedRef = useRef(false);
  const lastSlideChangeAtRef = useRef<number>(Date.now());
  const initialScrollDoneRef = useRef(false);
  const isMountedRef = useRef(true);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const persistTiming = useCallback(
    async (slideNumber: number, durationMs: number, forcedType?: 'slide_active' | 'pause' | 'resume' | 'idle') => {
      if (!cohortId) return;
      if (forcedType === 'pause' || forcedType === 'resume') {
        try {
          await timingRepo.create({
            id: `timing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            cohortId,
            deckId,
            slideNumber,
            eventType: forcedType,
            durationMs: 0,
          });
        } catch (err) {
          console.error('[PresentationTab] Failed to record pause/resume:', err);
        }
        return;
      }
      if (durationMs <= 0) return;
      const eventType = forcedType ?? (durationMs > IDLE_THRESHOLD_MS ? 'idle' : 'slide_active');
      try {
        await timingRepo.create({
          id: `timing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          cohortId,
          deckId,
          slideNumber,
          eventType,
          durationMs,
        });
      } catch (err) {
        console.error('[PresentationTab] Failed to record timing event:', err);
      }
    },
    [cohortId, deckId]
  );

  const persistProgress = useCallback(
    async (slideNumber: number) => {
      if (!cohortId) return;
      try {
        await progressRepo.upsert({
          id: `${cohortId}-${deckId}`,
          cohortId,
          deckId,
          slideNumber,
        });
      } catch (err) {
        console.error('[PresentationTab] Failed to record progress:', err);
      }
    },
    [cohortId, deckId]
  );

  // Measure viewer container so Fit Width / Fit Page stay responsive
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  // Compute effective scale
  const activePageSize = pageSizes[currentPage - 1] ?? pageSizes[0] ?? { width: 612, height: 792 };
  const effectiveScale = (() => {
    const padX = 48;
    const padY = 40;
    if (zoomMode === 'fit-width') {
      return Math.min(2.5, Math.max(0.35, (containerSize.width - padX) / activePageSize.width));
    }
    if (zoomMode === 'fit-page') {
      const sx = (containerSize.width - padX) / activePageSize.width;
      const sy = (containerSize.height - padY) / activePageSize.height;
      return Math.min(2.5, Math.max(0.35, Math.min(sx, sy)));
    }
    return zoomScale;
  })();

  // Load PDF, page dimensions, saved progress, and highlights
  useEffect(() => {
    isMountedRef.current = true;
    initialScrollDoneRef.current = false;
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        let targetPath = standaloneFilePath ?? '';
        let initialSlide = 1;

        if (!standaloneFilePath) {
          const loadedDeck = await deckRepo.get(deckId);
          if (cancelled || !isMountedRef.current) return;
          if (!loadedDeck) {
            setError(t('pdf.deckMissing'));
            return;
          }
          if (!loadedDeck.filePath) {
            setError(t('pdf.deckNoPath'));
            return;
          }
          targetPath = loadedDeck.filePath;
          setDeck(loadedDeck);
        }

        if (cohortId) {
          const [saved, savedHighlights] = await Promise.all([
            progressRepo.get(cohortId, deckId),
            window.electronAPI.pdfListHighlights(cohortId, deckId),
          ]);
          if (saved && saved.slideNumber >= 1) {
            initialSlide = saved.slideNumber;
          }
          setHighlights(savedHighlights);
        } else {
          setHighlights([]);
        }

        const bytes = await window.electronAPI.pdfReadFile(targetPath);
        if (cancelled || !isMountedRef.current) return;

        const data = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes);
        const loadingTask = pdfjsLib.getDocument({ data });
        loadingTaskRef.current = loadingTask;
        const pdf = await loadingTask.promise;
        if (cancelled || !isMountedRef.current) {
          await loadingTask.destroy();
          return;
        }

        // Read base viewport size of each page (fast metadata read)
        const sizes: Array<{ width: number; height: number }> = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const vp = page.getViewport({ scale: 1 });
          sizes.push({ width: vp.width, height: vp.height });
        }
        if (cancelled || !isMountedRef.current) return;

        const startPage = Math.min(Math.max(1, initialSlide), pdf.numPages);
        setPdfDoc(pdf);
        setPageSizes(sizes);
        setFilePath(targetPath);
        setTotalPages(pdf.numPages);
        currentPageRef.current = startPage;
        setCurrentPage(startPage);
        setPageInput(String(startPage));
        lastSlideChangeAtRef.current = Date.now();
        setLoading(false);

        if (cohortId && startPage > 1) {
          showToast(t('pdf.resumed', { slide: startPage }));
        }
      } catch (err) {
        if (cancelled || !isMountedRef.current) return;
        setError(t('pdf.errorLoad', { msg: (err as Error).message }));
        setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      if (cohortId && !isPausedRef.current && loadingTaskRef.current) {
        const durationMs = Math.max(0, Date.now() - lastSlideChangeAtRef.current);
        void persistTiming(currentPageRef.current, durationMs);
      }
      setPdfDoc(null);
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, [deckId, cohortId, standaloneFilePath, persistTiming, showToast, t]);

  const commitPageChange = useCallback(
    (newPage: number, recordTracking = true) => {
      if (totalPages === 0) return;
      const clamped = Math.min(Math.max(1, newPage), totalPages);
      const prev = currentPageRef.current;

      if (recordTracking && cohortId && clamped !== prev) {
        const now = Date.now();
        if (!isPausedRef.current) {
          const durationMs = Math.max(0, now - lastSlideChangeAtRef.current);
          void persistTiming(prev, durationMs);
        }
        lastSlideChangeAtRef.current = now;
        void persistProgress(clamped);
      }

      currentPageRef.current = clamped;
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [totalPages, cohortId, persistProgress, persistTiming]
  );

  const goToPage = useCallback(
    (pageNum: number, recordTracking = true) => {
      if (totalPages === 0) return;
      const clamped = Math.min(Math.max(1, pageNum), totalPages);
      commitPageChange(clamped, recordTracking);
      if (viewMode === 'scroll') {
        const targetEl = pageElementsRef.current.get(clamped);
        targetEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    [totalPages, commitPageChange, viewMode]
  );

  // Scroll to resumed slide once pages mount in scroll mode
  useEffect(() => {
    if (!loading && viewMode === 'scroll' && !initialScrollDoneRef.current && totalPages > 0) {
      initialScrollDoneRef.current = true;
      if (currentPageRef.current > 1) {
        requestAnimationFrame(() => {
          pageElementsRef.current
            .get(currentPageRef.current)
            ?.scrollIntoView({ behavior: 'auto', block: 'start' });
        });
      }
    }
  }, [loading, viewMode, totalPages]);

  // Track visible page while scrolling
  const handleVisibilityChange = useCallback(
    (pageNumber: number, ratio: number) => {
      if (viewMode !== 'scroll') return;
      visibilityRatiosRef.current.set(pageNumber, ratio);

      let bestPage = currentPageRef.current;
      let bestRatio = 0;
      for (const [p, r] of visibilityRatiosRef.current.entries()) {
        if (r > bestRatio) {
          bestRatio = r;
          bestPage = p;
        }
      }
      if (bestRatio >= 0.25 && bestPage !== currentPageRef.current) {
        commitPageChange(bestPage, true);
      }
    },
    [viewMode, commitPageChange]
  );

  // Sync page if fullscreen presentation window updates the same cohort + deck
  useEffect(() => {
    if (!cohortId || !window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId && payload.deckId === deckId) {
        goToPage(payload.slideNumber, false);
      }
    });
  }, [cohortId, deckId, goToPage]);

  // Zoom helpers
  const zoomIn = useCallback(() => {
    setZoomMode('custom');
    setZoomScale((prev) => {
      const base = zoomMode === 'custom' ? prev : effectiveScale;
      const next = ZOOM_STEPS.find((z) => z > base + 0.01);
      return next ?? Math.min(3, Number((base + 0.25).toFixed(2)));
    });
  }, [zoomMode, effectiveScale]);

  const zoomOut = useCallback(() => {
    setZoomMode('custom');
    setZoomScale((prev) => {
      const base = zoomMode === 'custom' ? prev : effectiveScale;
      const prevStep = [...ZOOM_STEPS].reverse().find((z) => z < base - 0.01);
      return prevStep ?? Math.max(0.35, Number((base - 0.25).toFixed(2)));
    });
  }, [zoomMode, effectiveScale]);

  // Ctrl + Mouse Wheel zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    if (e.deltaY < 0) zoomIn();
    else zoomOut();
  };

  // Highlight creation/deletion
  const handleCreateHighlight = useCallback(
    async (pageNumber: number, text: string, rects: PdfHighlightRect[], color: string) => {
      const id = `hl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const localHighlight: PdfHighlight = {
        id,
        cohortId: cohortId ?? '',
        deckId,
        pageNumber,
        color,
        text,
        rects,
        createdAt: new Date().toISOString(),
      };
      setHighlights((prev) => [...prev, localHighlight]);
      if (cohortId) {
        try {
          await window.electronAPI.pdfAddHighlight({
            id,
            cohortId,
            deckId,
            pageNumber,
            color,
            text,
            rects,
          });
          showToast(t('pdf.toast.highlightSaved'));
        } catch (err) {
          console.error('[PresentationTab] Failed to persist highlight:', err);
          showToast(t('pdf.toast.highlightFailed'));
        }
      } else {
        showToast(t('pdf.toast.highlightTemp'));
      }
    },
    [cohortId, deckId, showToast, t]
  );

  const handleDeleteHighlight = useCallback(
    async (id: string) => {
      setHighlights((prev) => prev.filter((h) => h.id !== id));
      if (cohortId) {
        try {
          await window.electronAPI.pdfDeleteHighlight(id);
        } catch (err) {
          console.error('[PresentationTab] Failed to delete highlight:', err);
        }
      }
    },
    [cohortId]
  );

  const handleCopySelection = useCallback(async () => {
    const selected = window.getSelection()?.toString() ?? '';
    if (!selected.trim()) {
      showToast(t('pdf.toast.selectFirst'));
      return;
    }
    try {
      await navigator.clipboard.writeText(selected);
      showToast(t('pdf.toast.copied'));
    } catch {
      document.execCommand('copy');
      showToast(t('pdf.toast.copiedPlain'));
    }
  }, [showToast, t]);

  const handleTogglePause = useCallback(() => {
    if (!cohortId) return;
    if (!isPausedRef.current) {
      const durationMs = Math.max(0, Date.now() - lastSlideChangeAtRef.current);
      void persistTiming(currentPageRef.current, durationMs);
      void persistTiming(currentPageRef.current, 0, 'pause');
      isPausedRef.current = true;
      setIsPaused(true);
      showToast(t('pdf.toast.paused'));
    } else {
      lastSlideChangeAtRef.current = Date.now();
      void persistTiming(currentPageRef.current, 0, 'resume');
      isPausedRef.current = false;
      setIsPaused(false);
      showToast(t('pdf.toast.resumed'));
    }
  }, [cohortId, persistTiming, showToast, t]);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        zoomIn();
        return;
      }
      if (e.ctrlKey && e.key === '-') {
        e.preventDefault();
        zoomOut();
        return;
      }
      if (e.ctrlKey && e.key === '0') {
        e.preventDefault();
        setZoomMode('fit-width');
        return;
      }

      if (e.key === 'Escape' && isFullscreen) {
        void document.exitFullscreen();
        return;
      }
      if (viewMode === 'single') {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
          e.preventDefault();
          goToPage(currentPageRef.current - 1);
        } else if (
          e.key === 'ArrowRight' ||
          e.key === 'ArrowDown' ||
          e.key === ' ' ||
          e.key === 'PageDown'
        ) {
          e.preventDefault();
          goToPage(currentPageRef.current + 1);
        }
      }
      if (e.key === 'Home') {
        e.preventDefault();
        goToPage(1);
      } else if (e.key === 'End' && totalPages > 0) {
        e.preventDefault();
        goToPage(totalPages);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, viewMode, goToPage, totalPages, zoomIn, zoomOut]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-canvas-soft text-muted text-sm">
        {t('pdf.opening')}
      </div>
    );
  }

  if (error || !pdfDoc || !filePath) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-canvas-soft p-8 text-center">
        <h2 className="text-base font-semibold text-fg mb-2">{t('pdf.unableTitle')}</h2>
        <p className="text-sm text-muted mb-5">{error || t('pdf.noPath')}</p>
        <button
          type="button"
          onClick={onClose}
          className="bg-primary text-white px-4 py-2 rounded-lg text-sm hover:bg-primary-hover"
        >
          {t('common.closeTab')}
        </button>
      </div>
    );
  }

  const zoomPercent = Math.round(effectiveScale * 100);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-canvas-soft select-none">
      {/* WPS-style white PDF Ribbon Toolbar */}
      <div className="bg-surface border-b border-line px-3 py-1.5 flex flex-wrap items-center gap-2 shrink-0">
        {/* Tool group: Select / Highlight / Copy */}
        <div className="flex items-center gap-1 pr-2 border-r border-line">
          <button
            type="button"
            onClick={() => setToolMode('select')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition ${
              toolMode === 'select'
                ? 'bg-sky-soft text-sky'
                : 'text-muted hover:bg-surface-3'
            }`}
            title={t('pdf.selectTitle')}
          >
            <CursorIcon className="w-3.5 h-3.5" />
            {t('pdf.selectTool')}
          </button>
          <button
            type="button"
            onClick={() => setToolMode('highlight')}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition ${
              toolMode === 'highlight'
                ? 'bg-warning-soft text-warning'
                : 'text-muted hover:bg-surface-3'
            }`}
            title={t('pdf.highlightTitle')}
          >
            <HighlighterIcon className="w-3.5 h-3.5" />
            {t('pdf.highlightTool')}
          </button>
          {toolMode === 'highlight' && (
            <div className="flex items-center gap-1 pl-1">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setHighlightColor(c.hex)}
                  style={{ backgroundColor: c.hex }}
                  title={t(c.labelKey)}
                  className={`w-4 h-4 rounded-full border transition ${
                    highlightColor === c.hex ? 'border-fg scale-110' : 'border-line-strong'
                  }`}
                />
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => void handleCopySelection()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-muted hover:bg-surface-3 transition"
            title={t('pdf.copyTitle')}
          >
            <CopyIcon className="w-3.5 h-3.5" />
            {t('pdf.copyTool')}
          </button>
        </div>

        {/* Navigation group */}
        <div className="flex items-center gap-1 pr-2 border-r border-line">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1 rounded text-muted hover:bg-surface-3 disabled:opacity-35"
            title={t('pdf.prevPage')}
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                const parsed = parseInt(pageInput, 10);
                if (parsed >= 1 && parsed <= totalPages) goToPage(parsed);
                else setPageInput(String(currentPage));
              }
            }}
            onBlur={() => setPageInput(String(currentPage))}
            className="w-10 text-center text-xs font-mono border border-line-strong rounded py-0.5 text-fg focus:border-accent-600 focus:outline-none"
            aria-label={t('pdf.currentPage')}
          />
          <span className="text-xs text-muted font-mono">/ {totalPages}</span>
          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="p-1 rounded text-muted hover:bg-surface-3 disabled:opacity-35"
            title={t('pdf.nextPage')}
          >
            <ChevronRightIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom group */}
        <div className="flex items-center gap-1 pr-2 border-r border-line">
          <button
            type="button"
            onClick={zoomOut}
            className="w-6 h-6 rounded text-fg-soft hover:bg-surface-3 text-sm font-medium leading-none"
            title={t('pdf.zoomOut')}
          >
            −
          </button>
          <select
            value={zoomMode === 'custom' ? String(zoomScale) : zoomMode}
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'fit-width' || v === 'fit-page') {
                setZoomMode(v);
              } else {
                setZoomMode('custom');
                setZoomScale(parseFloat(v));
              }
            }}
            className="text-xs border border-line-strong rounded px-1.5 py-0.5 bg-surface text-fg-soft focus:border-accent-600 focus:outline-none tabular-nums"
            aria-label={t('pdf.zoomLevel')}
          >
            <option value="fit-width">{t('pdf.fitWidth', { percent: zoomPercent })}</option>
            <option value="fit-page">{t('pdf.fitPage', { percent: zoomPercent })}</option>
            {ZOOM_STEPS.map((z) => (
              <option key={z} value={String(z)}>
                {Math.round(z * 100)}%
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={zoomIn}
            className="w-6 h-6 rounded text-fg-soft hover:bg-surface-3 text-sm font-medium leading-none"
            title={t('pdf.zoomIn')}
          >
            +
          </button>
        </div>

        {/* View mode toggle */}
        <div className="inline-flex rounded-md bg-surface-3 p-0.5 text-[11px] font-medium mr-1">
          <button
            type="button"
            onClick={() => setViewMode('scroll')}
            className={`px-2 py-0.5 rounded transition ${
              viewMode === 'scroll' ? 'bg-surface text-fg shadow-xs' : 'text-muted'
            }`}
          >
            {t('pdf.scroll')}
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('single');
              setZoomMode('fit-page');
            }}
            className={`px-2 py-0.5 rounded transition ${
              viewMode === 'single' ? 'bg-surface text-fg shadow-xs' : 'text-muted'
            }`}
          >
            {t('pdf.single')}
          </button>
        </div>

        <div className="flex-1" />

        {/* Right actions: Highlights drawer, Pause, Fullscreen, Pop-out */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowHighlightsPanel((p) => !p)}
            className={`px-2 py-1 rounded text-xs font-medium transition ${
              showHighlightsPanel
                ? 'bg-warning-soft text-warning'
                : 'text-muted hover:bg-surface-3'
            }`}
          >
            {t('pdf.highlights', { count: highlights.length })}
          </button>

          {cohortId && (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                className={`px-2 py-1 rounded text-xs font-medium transition ${
                  isPaused
                    ? 'bg-warning-solid text-white hover:bg-warning'
                    : 'bg-success-soft text-success border border-success-border hover:bg-success-soft'
                }`}
                title={isPaused ? t('pdf.resumeTitle') : t('pdf.pauseTitle')}
              >
                {isPaused ? t('pdf.paused') : t('pdf.tracking')}
              </button>
              <HelpTip label={t('pdf.tracking')}>
                {t('pdf.trackingHelp')}
              </HelpTip>
            </>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-fg-soft hover:bg-surface-3 transition"
            title={t('pdf.toggleFullscreen')}
          >
            <FullscreenIcon className="w-3.5 h-3.5" />
            {isFullscreen ? t('pdf.exit') : t('pdf.fullscreen')}
          </button>

          <button
            type="button"
            onClick={() => setShowModePicker(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-white text-xs font-medium hover:bg-accent-600 transition"
            title={t('pdf.presentModeTitle')}
          >
            <ExternalWindowIcon className="w-3.5 h-3.5" />
            {t('pdf.presentMode')}
          </button>
        </div>
      </div>

      {/* Main workspace: PDF canvas area + optional highlights sidebar */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <div
          ref={viewportRef}
          onWheel={handleWheel}
          className={`flex-1 overflow-auto p-5 select-text ${
            viewMode === 'single' ? 'flex items-center justify-center' : 'space-y-4'
          }`}
        >
          {viewMode === 'scroll' ? (
            pageSizes.map((size, idx) => {
              const pageNum = idx + 1;
              return (
                <PdfPageView
                  key={`${deckId}-${pageNum}`}
                  pdf={pdfDoc}
                  pageNumber={pageNum}
                  scale={effectiveScale}
                  baseWidth={size.width}
                  baseHeight={size.height}
                  toolMode={toolMode}
                  highlightColor={highlightColor}
                  highlights={highlights.filter((h) => h.pageNumber === pageNum)}
                  onCreateHighlight={(p, t, r, c) => void handleCreateHighlight(p, t, r, c)}
                  onVisibilityChange={handleVisibilityChange}
                  lazy
                  pageRef={(el) => {
                    if (el) pageElementsRef.current.set(pageNum, el);
                    else pageElementsRef.current.delete(pageNum);
                  }}
                />
              );
            })
          ) : (
            <PdfPageView
              key={`${deckId}-${currentPage}-single`}
              pdf={pdfDoc}
              pageNumber={currentPage}
              scale={effectiveScale}
              baseWidth={activePageSize.width}
              baseHeight={activePageSize.height}
              toolMode={toolMode}
              highlightColor={highlightColor}
              highlights={highlights.filter((h) => h.pageNumber === currentPage)}
              onCreateHighlight={(p, t, r, c) => void handleCreateHighlight(p, t, r, c)}
            />
          )}
        </div>

        {/* Highlights drawer */}
        {showHighlightsPanel && (
          <aside className="w-72 shrink-0 bg-surface border-l border-line flex flex-col select-text">
            <div className="px-4 py-2.5 border-b border-line flex items-center justify-between">
              <span className="text-xs font-semibold text-fg">
                {t('pdf.highlights', { count: highlights.length })}
              </span>
              <span className="text-[10px] text-muted">
                {cohortId ? t('pdf.savedLocally') : t('pdf.sessionOnly')}
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {highlights.length === 0 ? (
                <p className="text-xs text-muted text-center py-8">
                  {t('pdf.highlightsEmpty')}
                </p>
              ) : (
                highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="p-2.5 rounded-lg border border-line bg-surface-2/70 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => goToPage(hl.pageNumber)}
                        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-sky hover:underline"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-line-strong"
                          style={{ backgroundColor: hl.color }}
                        />
                        {t('pdf.pageN', { page: hl.pageNumber })}
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(hl.text);
                            showToast(t('pdf.toast.highlightCopied'));
                          }}
                          className="p-1 text-faint hover:text-fg-soft"
                          title={t('pdf.copyText')}
                        >
                          <CopyIcon className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteHighlight(hl.id)}
                          className="p-1 text-faint hover:text-danger"
                          title={t('pdf.deleteHighlight')}
                        >
                          <TrashIcon className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-fg-soft line-clamp-4">{hl.text}</p>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}

        {/* Toast feedback */}
        {toast && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-primary/90 text-white text-xs shadow-lg pointer-events-none z-20">
            {toast}
          </div>
        )}
      </div>

      {/* WPS-style bottom status bar */}
      <div className="h-7 px-3 bg-surface border-t border-line flex items-center justify-between text-[11px] text-muted shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="truncate font-medium text-fg-soft">{deckName}</span>
          <span>
            {t('common.pages', {
              count: deck && deck.totalSlides > 0 ? deck.totalSlides : totalPages,
            })}
          </span>
          {!cohortId && <span className="text-faint">{t('pdf.standalone')}</span>}
        </div>
        <div className="flex items-center gap-3 shrink-0 font-mono">
          <span>
            {t('pdf.pageN', { page: currentPage })} / {totalPages}
          </span>
          <span>{zoomPercent}%</span>
        </div>
      </div>

      <PresentationModeModal
        open={showModePicker}
        deckName={deckName}
        onClose={() => setShowModePicker(false)}
        onSelectMode={(mode, displayId) => {
          setShowModePicker(false);
          onEnterFullscreen(deckId, deckName, filePath, cohortId, { mode, displayId });
        }}
      />
    </div>
  );
}
