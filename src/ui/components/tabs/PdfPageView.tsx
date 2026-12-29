import { useEffect, useRef, useState } from 'react';
import { TextLayer, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import type { PdfHighlight, PdfHighlightRect } from '../../../types/electron-api';

interface PdfPageViewProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  baseWidth: number;
  baseHeight: number;
  toolMode: 'select' | 'highlight';
  highlightColor: string;
  highlights: PdfHighlight[];
  onCreateHighlight: (pageNumber: number, text: string, rects: PdfHighlightRect[], color: string) => void;
  onVisibilityChange?: (pageNumber: number, ratio: number) => void;
  lazy?: boolean;
  pageRef?: (el: HTMLDivElement | null) => void;
}

export function PdfPageView({
  pdf,
  pageNumber,
  scale,
  baseWidth,
  baseHeight,
  toolMode,
  highlightColor,
  highlights,
  onCreateHighlight,
  onVisibilityChange,
  lazy = false,
  pageRef,
}: PdfPageViewProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(!lazy);

  const displayWidth = Math.round(baseWidth * scale);
  const displayHeight = Math.round(baseHeight * scale);

  // Lazy-render trigger for continuous scroll mode
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (lazy && entry.isIntersecting) {
            setShouldRender(true);
          }
          onVisibilityChange?.(pageNumber, entry.intersectionRatio);
        }
      },
      {
        rootMargin: lazy ? '400px 0px' : '0px',
        threshold: [0, 0.25, 0.5, 0.75, 1],
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [lazy, pageNumber, onVisibilityChange]);

  // Render canvas + pdf.js TextLayer
  useEffect(() => {
    if (!shouldRender) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;
    let textLayerInstance: TextLayer | null = null;

    async function render() {
      const canvas = canvasRef.current;
      const textLayerEl = textLayerRef.current;
      if (!canvas || !textLayerEl) return;

      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled) return;

        const dpr = window.devicePixelRatio || 1;
        const cssViewport = page.getViewport({ scale });
        const renderViewport = page.getViewport({ scale: scale * dpr });

        canvas.style.width = `${cssViewport.width}px`;
        canvas.style.height = `${cssViewport.height}px`;
        canvas.width = Math.floor(renderViewport.width);
        canvas.height = Math.floor(renderViewport.height);

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        renderTask = page.render({
          canvasContext: ctx,
          canvas,
          viewport: renderViewport,
        });
        await renderTask.promise;
        renderTask = null;
        if (cancelled) return;

        // Build selectable text layer directly over canvas
        textLayerEl.replaceChildren();
        textLayerEl.style.setProperty('--total-scale-factor', String(scale));
        const textContent = await page.getTextContent();
        if (cancelled) return;

        textLayerInstance = new TextLayer({
          textContentSource: textContent,
          container: textLayerEl,
          viewport: cssViewport,
        });
        await textLayerInstance.render();
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name !== 'RenderingCancelledException' && name !== 'AbortException') {
          console.error(`[PdfPageView] Failed to render page ${pageNumber}:`, err);
        }
      }
    }

    void render();

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayerInstance?.cancel();
    };
  }, [pdf, pageNumber, scale, shouldRender]);

  // Capture text selection to create highlight when in Highlight mode
  const handleMouseUp = () => {
    if (toolMode !== 'highlight') return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const text = selection.toString().trim();
    const wrapper = wrapperRef.current;
    if (!text || !wrapper || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    if (!wrapper.contains(range.commonAncestorContainer)) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    if (wrapperRect.width === 0 || wrapperRect.height === 0) return;

    const clientRects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 1 && r.height > 1
    );
    if (clientRects.length === 0) return;

    // Normalize rects to [0..1] so highlights scale cleanly across zoom levels
    const rects: PdfHighlightRect[] = clientRects.map((r) => ({
      x: Math.max(0, (r.left - wrapperRect.left) / wrapperRect.width),
      y: Math.max(0, (r.top - wrapperRect.top) / wrapperRect.height),
      w: Math.min(1, r.width / wrapperRect.width),
      h: Math.min(1, r.height / wrapperRect.height),
    }));

    onCreateHighlight(pageNumber, text, rects, highlightColor);
    selection.removeAllRanges();
  };

  return (
    <div
      ref={(el) => {
        wrapperRef.current = el;
        pageRef?.(el);
      }}
      data-page-number={pageNumber}
      style={{ width: `${displayWidth}px`, height: `${displayHeight}px` }}
      className="relative bg-white shadow-[0_2px_10px_rgba(15,23,42,0.12)] border border-[#d4dce6] shrink-0 mx-auto"
      onMouseUp={handleMouseUp}
    >
      <canvas ref={canvasRef} className="block" />

      {/* Persisted highlight annotations */}
      <div className="absolute inset-0 pointer-events-none z-[1]">
        {highlights.map((hl) =>
          hl.rects.map((r, i) => (
            <div
              key={`${hl.id}-${i}`}
              style={{
                left: `${r.x * 100}%`,
                top: `${r.y * 100}%`,
                width: `${r.w * 100}%`,
                height: `${r.h * 100}%`,
                backgroundColor: hl.color,
              }}
              className="absolute rounded-[2px] opacity-45 mix-blend-multiply"
            />
          ))
        )}
      </div>

      {/* Transparent pdf.js text selection layer */}
      <div
        ref={textLayerRef}
        className={`textLayer ${toolMode === 'highlight' ? 'highlight-mode' : ''}`}
      />
    </div>
  );
}
