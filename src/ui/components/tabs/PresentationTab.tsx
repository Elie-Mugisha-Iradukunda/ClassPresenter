import { useState, useEffect, useRef, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { Deck } from '../../../domain/decks/deck.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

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
    cohortId?: string | null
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
  const [deck, setDeck] = useState<Deck | null>(null);
  const [filePath, setFilePath] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [isRendering, setIsRendering] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadingTaskRef = useRef<PDFDocumentLoadingTask | null>(null);
  const pdfDocRef = useRef<PDFDocumentProxy | null>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const isMountedRef = useRef(true);
  const currentPageRef = useRef(1);
  const lastSlideChangeAtRef = useRef<number>(Date.now());

  const persistTiming = useCallback(
    async (slideNumber: number, durationMs: number) => {
      if (!cohortId || durationMs <= 0) return;
      try {
        await timingRepo.create({
          id: `timing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          cohortId,
          deckId,
          slideNumber,
          eventType: 'slide_active',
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

  const renderPage = useCallback(async (pageNum: number) => {
    const pdf = pdfDocRef.current;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!pdf || !canvas || !container) return;

    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    setIsRendering(true);
    try {
      const page = await pdf.getPage(pageNum);
      if (!isMountedRef.current) return;

      const dpr = window.devicePixelRatio || 1;
      const baseViewport = page.getViewport({ scale: 1 });
      const availWidth = Math.max(100, container.clientWidth - 32);
      const availHeight = Math.max(100, container.clientHeight - 32);
      const fitScale = Math.min(availWidth / baseViewport.width, availHeight / baseViewport.height);
      const scaledViewport = page.getViewport({ scale: fitScale * dpr });

      canvas.style.width = `${baseViewport.width * fitScale}px`;
      canvas.style.height = `${baseViewport.height * fitScale}px`;
      canvas.width = Math.floor(scaledViewport.width);
      canvas.height = Math.floor(scaledViewport.height);

      const context = canvas.getContext('2d');
      if (!context) return;

      const renderTask = page.render({
        canvasContext: context,
        canvas,
        viewport: scaledViewport,
      });
      renderTaskRef.current = renderTask;
      await renderTask.promise;
      renderTaskRef.current = null;

      if (isMountedRef.current) {
        setIsRendering(false);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'RenderingCancelledException') {
        return;
      }
      console.error('[PresentationTab] Error rendering page:', err);
      if (isMountedRef.current) {
        setIsRendering(false);
        setError('Failed to render PDF: ' + (err as Error).message);
      }
    }
  }, []);

  const navigateToPage = useCallback(
    async (pageNum: number, recordTracking = true) => {
      const pdf = pdfDocRef.current;
      if (!pdf) return;
      const clamped = Math.min(Math.max(1, pageNum), pdf.numPages);
      const prevSlide = currentPageRef.current;

      if (recordTracking && cohortId && clamped !== prevSlide) {
        const now = Date.now();
        const durationMs = Math.max(0, now - lastSlideChangeAtRef.current);
        lastSlideChangeAtRef.current = now;
        void persistTiming(prevSlide, durationMs);
        void persistProgress(clamped);
      } else if (recordTracking && cohortId && clamped === prevSlide) {
        void persistProgress(clamped);
      }

      currentPageRef.current = clamped;
      setCurrentPage(clamped);
      await renderPage(clamped);
    },
    [cohortId, persistProgress, persistTiming, renderPage]
  );

  // Load deck metadata + PDF bytes once per deck
  useEffect(() => {
    isMountedRef.current = true;
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError(null);

        let targetPath = standaloneFilePath ?? '';
        let loadedDeck: Deck | null = null;
        let initialSlide = 1;

        if (!standaloneFilePath) {
          loadedDeck = await deckRepo.get(deckId);
          if (cancelled || !isMountedRef.current) return;
          if (!loadedDeck) {
            setError('Deck not found in database.');
            return;
          }
          if (!loadedDeck.filePath) {
            setError('This deck has no file path stored.');
            return;
          }
          targetPath = loadedDeck.filePath;
          setDeck(loadedDeck);
        }

        if (cohortId) {
          const saved = await progressRepo.get(cohortId, deckId);
          if (saved && saved.slideNumber >= 1) {
            initialSlide = saved.slideNumber;
          }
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

        pdfDocRef.current = pdf;

        const startPage = Math.min(Math.max(1, initialSlide), pdf.numPages);
        setFilePath(targetPath);
        setTotalPages(pdf.numPages);
        currentPageRef.current = startPage;
        setCurrentPage(startPage);
        lastSlideChangeAtRef.current = Date.now();
        setLoading(false);
      } catch (err) {
        if (cancelled || !isMountedRef.current) return;
        setError('Error loading PDF: ' + (err as Error).message);
        setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
      if (cohortId && pdfDocRef.current) {
        const durationMs = Math.max(0, Date.now() - lastSlideChangeAtRef.current);
        void persistTiming(currentPageRef.current, durationMs);
      }
      pdfDocRef.current = null;
      if (loadingTaskRef.current) {
        void loadingTaskRef.current.destroy();
        loadingTaskRef.current = null;
      }
    };
  }, [deckId, cohortId, standaloneFilePath, persistTiming]);

  // Render once loading finishes and the canvas is mounted
  useEffect(() => {
    if (!loading && !error && pdfDocRef.current) {
      void renderPage(currentPageRef.current);
    }
  }, [loading, error, renderPage]);

  // Re-render on window resize
  useEffect(() => {
    const handleResize = () => {
      if (pdfDocRef.current && !loading) {
        void renderPage(currentPageRef.current);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [loading, renderPage]);

  // Sync page if fullscreen presentation window updates the same cohort + deck
  useEffect(() => {
    if (!cohortId || !window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId && payload.deckId === deckId) {
        void navigateToPage(payload.slideNumber, false);
      }
    });
  }, [cohortId, deckId, navigateToPage]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen();
    } else {
      void document.exitFullscreen();
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape' && isFullscreen) {
        void document.exitFullscreen();
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        void navigateToPage(currentPageRef.current - 1);
      } else if (
        e.key === 'ArrowRight' ||
        e.key === 'ArrowDown' ||
        e.key === ' ' ||
        e.key === 'PageDown'
      ) {
        e.preventDefault();
        void navigateToPage(currentPageRef.current + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        void navigateToPage(1);
      } else if (e.key === 'End' && totalPages > 0) {
        e.preventDefault();
        void navigateToPage(totalPages);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen, navigateToPage, totalPages]);

  const enterFullscreenApp = useCallback(() => {
    if (filePath) {
      onEnterFullscreen(deckId, deckName, filePath, cohortId);
    }
  }, [filePath, deckId, deckName, cohortId, onEnterFullscreen]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-brand-600">
        Loading presentation...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-lg font-bold text-brand-900 mb-2">Error</h2>
        <p className="text-brand-600 mb-6">{error}</p>
        <button
          type="button"
          onClick={onClose}
          className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800"
        >
          Close Tab
        </button>
      </div>
    );
  }

  if (!filePath) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <h2 className="text-lg font-bold text-brand-900 mb-2">No File Available</h2>
        <p className="text-brand-600 mb-4">Deck: {deckName}</p>
        <button
          type="button"
          onClick={onClose}
          className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800"
        >
          Close Tab
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-brand-900 text-brand-50">
      {/* Header */}
      <div className="flex items-center justify-between h-12 px-4 bg-brand-800 border-b border-brand-700 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-medium text-sm truncate max-w-[320px]">{deckName}</span>
          {cohortId ? (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-accent-600/30 text-accent-100 shrink-0">
              Tracking on
            </span>
          ) : (
            <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-brand-700 text-brand-300 shrink-0">
              Standalone
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-brand-400 font-mono">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="px-2.5 h-8 rounded bg-brand-700 hover:bg-brand-600 text-xs text-brand-100 transition"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
          <button
            type="button"
            onClick={enterFullscreenApp}
            className="px-2.5 h-8 rounded bg-brand-700 hover:bg-brand-600 text-xs text-brand-100 transition"
            title="Open in Presentation Window"
          >
            Pop-out Window
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded bg-red-600 hover:bg-red-700 flex items-center justify-center text-white transition"
            title="Close"
          >
            ×
          </button>
        </div>
      </div>

      {/* PDF viewer area */}
      <div
        ref={containerRef}
        className="relative flex-1 flex items-center justify-center p-4 overflow-hidden bg-brand-900"
      >
        <canvas
          ref={canvasRef}
          className="rounded bg-white shadow-lg"
        />
        {isRendering && (
          <div className="absolute top-3 right-4 px-2.5 py-1 rounded bg-brand-800/80 text-xs text-brand-200">
            Rendering…
          </div>
        )}
        {/* Page navigation overlay */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-white/95 backdrop-blur px-4 py-2 rounded-full shadow-lg">
          <button
            type="button"
            onClick={() => void navigateToPage(currentPage - 1)}
            disabled={currentPage <= 1}
            className="w-8 h-8 rounded-full bg-brand-900 text-white flex items-center justify-center hover:bg-brand-700 disabled:opacity-40 transition"
            aria-label="Previous slide"
          >
            ←
          </button>
          <span className="text-xs text-brand-900 font-semibold font-mono min-w-[56px] text-center">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => void navigateToPage(currentPage + 1)}
            disabled={currentPage >= totalPages || totalPages === 0}
            className="w-8 h-8 rounded-full bg-brand-900 text-white flex items-center justify-center hover:bg-brand-700 disabled:opacity-40 transition"
            aria-label="Next slide"
          >
            →
          </button>
        </div>
      </div>

      {/* Footer */}
      <div className="h-10 px-4 bg-brand-800 border-t border-brand-700 flex items-center justify-between text-xs text-brand-400 shrink-0">
        <span>
          {deck && deck.totalSlides > 0 ? `${deck.totalSlides} pages` : totalPages > 0 ? `${totalPages} pages` : 'Unknown pages'}
        </span>
        <span>Arrow keys / Space / PageUp &amp; PageDown / Home / End</span>
      </div>
    </div>
  );
}
