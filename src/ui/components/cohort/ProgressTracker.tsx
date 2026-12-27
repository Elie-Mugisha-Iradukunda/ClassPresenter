import { useState, useEffect, useCallback, useRef } from 'react';
import type { Progress } from '../../../domain/progress/progress.entity';
import type { TimingEventType } from '../../../domain/timing/timing-event.entity';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

interface ProgressTrackerProps {
  cohortId: string | null;
  deckId: string;
}

export function ProgressTracker({ cohortId, deckId }: ProgressTrackerProps) {
  console.log('[ProgressTracker] Component mounted', { cohortId, deckId });

  const [currentSlide, setCurrentSlide] = useState(0);
  const [savedProgress, setSavedProgress] = useState<Progress | null>(null);
  const [isAutoTracking, setIsAutoTracking] = useState(false);
  const [message, setMessage] = useState('');
  const isTrackingRef = useRef(false);
  const lastSlideTimeRef = useRef<number | null>(null);

  const electronAPI = window.electronAPI as unknown as {
    pdfOpenPresentation: (filePath: string, deckId: string) => Promise<unknown>;
  };

  console.log('[ProgressTracker] electronAPI available:', !!window.electronAPI);
  console.log('[ProgressTracker] pdfOpenPresentation available:', !!window.electronAPI?.pdfOpenPresentation);

  const loadSavedProgress = useCallback(async () => {
    if (!cohortId || !deckId) return;
    try {
      console.log('[ProgressTracker] loadSavedProgress: calling progressRepo.get');
      const progress = await progressRepo.get(cohortId, deckId);
      console.log('[ProgressTracker] loadSavedProgress: got progress:', progress);
      setSavedProgress(progress);
      if (progress) {
        setCurrentSlide(progress.slideNumber);
        setMessage(`Resumed at slide ${progress.slideNumber} (saved ${progress.updatedAt})`);
      }
    } catch (err) {
      console.error('[ProgressTracker] loadSavedProgress error:', err);
      setMessage('Error loading saved progress: ' + (err as Error).message);
    }
  }, [cohortId, deckId, progressRepo]);

  const recordStoppingPoint = useCallback(
    async (slide: number) => {
      if (!cohortId || !deckId) return;
      try {
        await progressRepo.upsert({
          id: `${cohortId}-${deckId}`,
          cohortId,
          deckId,
          slideNumber: slide,
        });
      } catch (err) {
        setMessage('Error auto-saving stopping point: ' + (err as Error).message);
      }
    },
    [cohortId, deckId, progressRepo]
  );

  const recordTimingEvent = useCallback(
    async (eventType: TimingEventType, durationMs: number) => {
      if (!cohortId || !deckId) return;
      try {
        await timingRepo.create({
          id: `timing-${Date.now()}`,
          cohortId,
          deckId,
          slideNumber: currentSlide,
          eventType,
          durationMs,
        });
      } catch (err) {
        setMessage('Error recording timing event: ' + (err as Error).message);
      }
    },
    [cohortId, deckId, currentSlide, timingRepo]
  );

  // Open the PDF viewer for the current deck — works whether or not tracking is already active.
  const openPdfForDeck = useCallback(async () => {
    if (!cohortId || !deckId) return;
    try {
      console.log('[ProgressTracker] openPdfForDeck: calling deckRepo.get', deckId);
      const deck = await deckRepo.get(deckId);
      console.log('[ProgressTracker] openPdfForDeck: deckRepo.get result:', deck);
      if (deck && deck.filePath) {
        console.log('[ProgressTracker] openPdfForDeck: calling pdfOpenPresentation', deck.filePath, deckId);
        await electronAPI.pdfOpenPresentation(deck.filePath, deckId);
        console.log('[ProgressTracker] openPdfForDeck: pdfOpenPresentation returned');
      } else {
        console.log('[ProgressTracker] openPdfForDeck: no deck or no filePath', deck ? { hasFilePath: !!deck.filePath } : 'no deck');
        setMessage('This material has no file on disk. Please re-import it using "+ Import PDF".');
      }
    } catch (err) {
      console.error('[ProgressTracker] openPdfForDeck error:', err);
      setMessage(`Error opening PDF: ${(err as Error).message}`);
    }
  }, [cohortId, deckId, deckRepo]);

  // Auto-start tracking when component mounts — no manual start, no stop button
  const startTracking = useCallback(async () => {
    console.log('[ProgressTracker] startTracking called', { cohortId, deckId, isTrackingRef: isTrackingRef.current });
    if (!cohortId || !deckId) {
      console.log('[ProgressTracker] startTracking: missing cohortId or deckId');
      return;
    }
    if (isTrackingRef.current) {
      console.log('[ProgressTracker] startTracking: already tracking');
      return;
    }

    isTrackingRef.current = true;
    setIsAutoTracking(true);
    lastSlideTimeRef.current = Date.now();
    await loadSavedProgress();
    setMessage('Tracking started — slide changes are saved automatically');
  }, [cohortId, deckId, loadSavedProgress]);

  // Open the PDF whenever the deck changes, even if tracking is already active.
  useEffect(() => {
    if (!cohortId || !deckId) return;
    openPdfForDeck();
  }, [cohortId, deckId, openPdfForDeck]);

  // Auto-start tracking when cohort/deck is selected (only on first mount per deck).
  useEffect(() => {
    console.log('[ProgressTracker] useEffect: deckId changed', { cohortId, deckId, isTrackingRef: isTrackingRef.current });
    if (!cohortId || !deckId || isTrackingRef.current) {
      console.log('[ProgressTracker] useEffect: skipping startTracking (already tracking)');
      return;
    }
    startTracking();
  }, [cohortId, deckId, startTracking]);

  const goToSlide = async (slide: number) => {
    if (slide < 0) return;

    if (isTrackingRef.current && lastSlideTimeRef.current !== null) {
      const now = Date.now();
      const durationMs = now - lastSlideTimeRef.current;
      await recordTimingEvent('slide_active', durationMs);
      lastSlideTimeRef.current = now;
    } else if (isTrackingRef.current) {
      lastSlideTimeRef.current = Date.now();
    }

    setCurrentSlide(slide);

    if (isTrackingRef.current) {
      await recordStoppingPoint(slide);
    }
  };

  const prevSlide = () => goToSlide(currentSlide - 1);
  const nextSlide = () => goToSlide(currentSlide + 1);

  useEffect(() => {
    if (!isTrackingRef.current) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageUp'
      ) {
        event.preventDefault();
        prevSlide();
        return;
      }
      if (
        event.key === 'ArrowRight' ||
        event.key === 'ArrowDown' ||
        event.key === ' ' ||
        event.key === 'PageDown'
      ) {
        event.preventDefault();
        nextSlide();
        return;
      }
      if (event.key === 'Home') {
        event.preventDefault();
        goToSlide(0);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTrackingRef.current, prevSlide, nextSlide, goToSlide]);

  useEffect(() => {
    const handleBeforeUnload = async () => {
      if (isTrackingRef.current && cohortId && deckId && currentSlide > 0) {
        await recordStoppingPoint(currentSlide);
        if (lastSlideTimeRef.current !== null) {
          const now = Date.now();
          const durationMs = now - lastSlideTimeRef.current;
          await recordTimingEvent('slide_active', durationMs);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isTrackingRef.current, cohortId, deckId, currentSlide, recordStoppingPoint, recordTimingEvent]);

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold">Tracking</h2>
        <span className="px-2 py-1 rounded-full bg-brand-500 text-white text-xs font-bold">
          LIVE — Auto-saving
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Deck</label>
            <input
              type="text"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={deckId}
              readOnly
              placeholder="Deck ID"
            />
          </div>
          <div className="p-4 bg-brand-50 rounded-lg border border-brand-200">
            <p className="text-xs text-brand-500 uppercase mb-2">Keyboard Controls</p>
            <ul className="text-sm text-brand-900 space-y-1">
              <li>← ↑ PageUp: Previous slide</li>
              <li>→ ↓ Space PageDown: Next slide</li>
              <li>Home: First slide</li>
            </ul>
            <p className="mt-2 text-xs text-brand-500">
              Tracking is automatic — every slide change is saved.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-brand-900 rounded-lg text-white">
            <div>
              <p className="text-xs text-brand-400 uppercase">Current Slide</p>
              <p className="text-3xl font-bold">{currentSlide}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-brand-400 uppercase">
                Auto-saving on change
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={prevSlide}
              disabled={!isAutoTracking || currentSlide <= 0}
              className="flex-1 bg-brand-600 text-white py-3 rounded hover:bg-brand-700 disabled:opacity-50 transition"
            >
              ← Previous
            </button>
            <button
              onClick={nextSlide}
              disabled={!isAutoTracking}
              className="flex-1 bg-brand-600 text-white py-3 rounded hover:bg-brand-700 disabled:opacity-50 transition"
            >
              Next →
            </button>
          </div>
        </div>
      </div>
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
