import { useState, useEffect, useCallback, useRef } from 'react';
import type { Progress } from '../../../domain/progress/progress.entity';
import type { TimingEventType, CreateTimingEventInput } from '../../../domain/timing/timing-event.entity';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';

const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

interface ProgressTrackerProps {
  cohortId: string | null;
  deckId: string;
  onDeckIdChange: (deckId: string) => void;
}

export function ProgressTracker({ cohortId, deckId, onDeckIdChange }: ProgressTrackerProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [totalSlides, setTotalSlides] = useState(0);
  const [savedProgress, setSavedProgress] = useState<Progress | null>(null);
  const [isAutoTracking, setIsAutoTracking] = useState(false);
  const [message, setMessage] = useState('');
  const isTrackingRef = useRef(false);
  const lastSlideTimeRef = useRef<number | null>(null);

  const loadSavedProgress = useCallback(async () => {
    if (!cohortId || !deckId) return;
    try {
      const progress = await progressRepo.get(cohortId, deckId);
      setSavedProgress(progress);
      if (progress) {
        setCurrentSlide(progress.slideNumber);
        setMessage(`Resumed at slide ${progress.slideNumber} (saved ${progress.updatedAt})`);
      }
    } catch (err) {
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
        setMessage(`Auto-saved: at slide ${slide}`);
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

  const startTracking = async () => {
    if (!cohortId || !deckId) {
      setMessage('Please select a cohort and enter a deck ID.');
      return;
    }
    if (isTrackingRef.current) {
      setMessage('Already tracking this deck.');
      return;
    }

    isTrackingRef.current = true;
    setIsAutoTracking(true);
    lastSlideTimeRef.current = Date.now();
    await loadSavedProgress();
    setMessage(
      `Auto-tracking started — slide changes are now saved automatically`
    );
  };

  const stopTracking = () => {
    isTrackingRef.current = false;
    setIsAutoTracking(false);
    lastSlideTimeRef.current = null;
    setMessage('Auto-tracking stopped.');
  };

  // Auto-start tracking when deckId changes (e.g., after clicking Resume)
  useEffect(() => {
    if (!cohortId || !deckId || isTrackingRef.current) return;
    startTracking();
  }, [cohortId, deckId, startTracking]);

  const goToSlide = async (slide: number) => {
    if (slide < 0) return;
    if (totalSlides > 0 && slide > totalSlides) return;

    // Record timing event for the slide we're leaving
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
      if (event.key === 'End' && totalSlides > 0) {
        event.preventDefault();
        goToSlide(totalSlides - 1);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTrackingRef.current, currentSlide, totalSlides, prevSlide, nextSlide, goToSlide]);

  useEffect(() => {
    const handleBeforeUnload = async () => {
      if (isTrackingRef.current && cohortId && deckId && currentSlide > 0) {
        await recordStoppingPoint(currentSlide);
        // Record final timing event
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
        <h2 className="text-xl font-semibold">Stop Tracking</h2>
        {isAutoTracking ? (
          <span className="px-2 py-1 rounded-full bg-brand-500 text-white text-xs font-bold">
            LIVE — Auto-saving
          </span>
        ) : (
          <span className="px-2 py-1 rounded-full bg-brand-400 text-white text-xs font-bold">
            Idle
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Deck ID</label>
            <input
              type="text"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={deckId}
              onChange={(e) => onDeckIdChange(e.target.value)}
              placeholder="e.g., deck-java-101"
              disabled={isAutoTracking}
            />
          </div>
          <div className="flex items-center gap-4">
            <button
              onClick={startTracking}
              disabled={isAutoTracking || !deckId || !cohortId}
              className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 disabled:opacity-50 transition"
            >
              Start Auto-Tracking
            </button>
            <button
              onClick={stopTracking}
              disabled={!isAutoTracking}
              className="bg-brand-600 text-white px-6 py-2 rounded hover:bg-brand-700 disabled:opacity-50 transition"
            >
              Stop Tracking
            </button>
          </div>
          <div className="p-4 bg-brand-50 rounded-lg border border-brand-200">
            <p className="text-xs text-brand-500 uppercase mb-2">Keyboard Controls</p>
            <ul className="text-sm text-brand-900 space-y-1">
              <li>← ↑ PageUp: Previous slide</li>
              <li>→ ↓ Space PageDown: Next slide</li>
              <li>Home: First slide</li>
              <li>End: Last slide</li>
            </ul>
            <p className="mt-2 text-xs text-brand-500">
              Every slide change is saved automatically.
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
              {totalSlides > 0 ? (
                <p className="text-xs text-brand-400 uppercase mb-1">of {totalSlides}</p>
              ) : null}
              <p className="text-xs text-brand-400 uppercase">
                {isAutoTracking ? 'Auto-saving on change' : 'Tracking not started'}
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
              disabled={!isAutoTracking || (totalSlides > 0 && currentSlide >= totalSlides)}
              className="flex-1 bg-brand-600 text-white py-3 rounded hover:bg-brand-700 disabled:opacity-50 transition"
            >
              Next →
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Total Slides (optional)</label>
            <input
              type="number"
              min="0"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={totalSlides}
              onChange={(e) => setTotalSlides(parseInt(e.target.value) || 0)}
              disabled={isAutoTracking}
            />
          </div>
        </div>
      </div>
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
