import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Deck } from '../../../domain/decks/deck.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

const deckRepo = new DeckRepositoryIpc();

interface PresentationTabProps {
  deckId: string;
  deckName: string;
  onClose: () => void;
  onEnterFullscreen: (deckId: string, deckName: string, filePath: string) => void;
}

export function PresentationTab({
  deckId,
  deckName,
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pdfDocRef = useRef<any>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    loadDeck();
    return () => {
      isMountedRef.current = false;
    };
  }, [deckId]);

  const loadDeck = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const d = await deckRepo.get(deckId);
      if (!isMountedRef.current) return;
      if (d) {
        setDeck(d);
        setFilePath(d.filePath || '');
        if (!d.filePath) {
          setError('This deck has no file path stored.');
        }
      } else {
        setError('Deck not found in database.');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setError('Error loading deck: ' + (err as Error).message);
    } finally {
      if (!isMountedRef.current) return;
      setLoading(false);
    }
  }, [deckId]);

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => {
        setIsFullscreen(true);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullscreen(false);
      });
    }
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        document.exitFullscreen();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Render PDF page
  const renderPage = useCallback(async (pageNum: number) => {
    if (!filePath) return;
    setIsRendering(true);

    try {
      const pdfjsLib = await import('pdfjs-dist');
      // Use local worker file - /pdf.worker.js in dev (served by Vite/public), ./pdf.worker.js in prod (relative to HTML)
      pdfjsLib.GlobalWorkerOptions.workerSrc = import.meta.env.DEV
        ? '/pdf.worker.js'
        : './pdf.worker.js';

      const pdfUrl = filePath.startsWith('file://')
        ? filePath
        : `file:///${filePath.replace(/\\/g, '/')}`;

      const loadingTask = pdfjsLib.getDocument({ url: pdfUrl });
      const pdf = await loadingTask.promise;
      if (!isMountedRef.current) return;
      pdfDocRef.current = pdf;
      setTotalPages(pdf.numPages);

      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.5 });

      const canvas = canvasRef.current;
      if (!canvas) return;

      const context = canvas.getContext('2d');
      if (!context) return;

      const containerWidth = canvas.parentElement?.clientWidth || 800;
      const containerHeight = canvas.parentElement?.clientHeight || 600;
      const scale = Math.min(
        containerWidth / viewport.width,
        containerHeight / viewport.height
      );
      const scaledViewport = page.getViewport({ scale: scale * 1.5 });

      canvas.height = scaledViewport.height;
      canvas.width = scaledViewport.width;

      const renderContext = {
        canvasContext: context,
        canvas: canvas,
        viewport: scaledViewport,
      };
      await page.render(renderContext).promise;

      if (isMountedRef.current) {
        setCurrentPage(pageNum);
        setIsRendering(false);
      }
    } catch (err) {
      console.error('Error rendering page:', err);
      if (isMountedRef.current) {
        setIsRendering(false);
        setError('Failed to render PDF: ' + (err as Error).message);
      }
    }
  }, [filePath]);

  // Initial render - only run once when filePath is available
  useEffect(() => {
    if (filePath) {
      renderPage(1);
    }
  }, [filePath, renderPage]);

  const goToPage = useCallback((pageNum: number) => {
    if (pageNum < 1 || pageNum > totalPages) return;
    setCurrentPage(pageNum);
  }, [totalPages]);

  const prevPage = useCallback(() => goToPage(currentPage - 1), [currentPage, goToPage]);
  const nextPage = useCallback(() => goToPage(currentPage + 1), [currentPage, goToPage]);

  const enterFullscreenApp = useCallback(() => {
    if (filePath) {
      onEnterFullscreen(deckId, deckName, filePath);
    }
  }, [filePath, deckId, deckName, onEnterFullscreen]);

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

  if (!deck || !filePath) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <h2 className="text-lg font-bold text-brand-900 mb-2">No File Available</h2>
        <p className="text-brand-600 mb-4">
          Deck: {deckName}<br />
          Deck ID: {deckId}<br />
          File path: {deck?.filePath || 'not stored'}
        </p>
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
      {/* Tab header */}
      <div className="flex items-center justify-between h-12 px-4 bg-brand-800 border-b border-brand-700">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 rounded bg-brand-500 flex items-center justify-center text-brand-900 font-bold text-xs">
            📄
          </div>
          <span className="font-medium text-sm truncate max-w-[200px]">{deckName}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-brand-400">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-8 h-8 rounded bg-brand-700 hover:bg-brand-600 flex items-center justify-center text-brand-400 hover:text-white transition"
            title="Toggle Fullscreen"
          >
            {isFullscreen ? '⛶' : '⛶'}
          </button>
          <button
            type="button"
            onClick={enterFullscreenApp}
            className="w-8 h-8 rounded bg-brand-700 hover:bg-brand-600 flex items-center justify-center text-brand-400 hover:text-white transition"
            title="Open in Presentation Window"
          >
            🖥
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
      <div className="flex-1 flex items-center justify-center p-4 overflow-auto bg-brand-800">
        <div className="relative w-full max-w-full max-h-full border border-brand-600 rounded-lg bg-white shadow-lg">
          {isRendering ? (
            <div className="absolute inset-0 flex items-center justify-center bg-brand-50 rounded-lg">
              <div className="text-brand-600 text-sm">Rendering page...</div>
            </div>
          ) : null}
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-full object-contain"
          />
          {/* Page navigation overlay */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow">
            <button
              type="button"
              onClick={prevPage}
              disabled={currentPage <= 1}
              className="w-8 h-8 rounded bg-brand-600 text-white flex items-center justify-center hover:bg-brand-700 disabled:opacity-50 transition"
            >
              ←
            </button>
            <span className="text-xs text-brand-900 font-medium">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={nextPage}
              disabled={currentPage >= totalPages || totalPages === 0}
              className="w-8 h-8 rounded bg-brand-600 text-white flex items-center justify-center hover:bg-brand-700 disabled:opacity-50 transition"
            >
              →
            </button>
          </div>
        </div>
      </div>

      {/* Footer with actions */}
      <div className="h-12 px-4 bg-brand-800 border-t border-brand-700 flex items-center justify-between">
        <div className="text-xs text-brand-400">
          {deck.totalSlides > 0 ? `${deck.totalSlides} pages` : 'Unknown pages'}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="text-sm text-brand-400 hover:text-brand-500"
          >
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </button>
          <button
            type="button"
            onClick={enterFullscreenApp}
            className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 text-sm transition"
          >
            Open in Presentation Window
          </button>
        </div>
      </div>
    </div>
  );
}
