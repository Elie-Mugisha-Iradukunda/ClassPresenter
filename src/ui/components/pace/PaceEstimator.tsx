import { useState, useEffect, useCallback } from 'react';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';

const timingRepo = new TimingEventRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();

interface PaceEstimatorProps {
  cohortId: string;
  deckId: string;
  totalSlides: number;
}

export function PaceEstimator({ cohortId, deckId, totalSlides }: PaceEstimatorProps) {
  const [estimate, setEstimate] = useState<PaceEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const computeEstimate = useCallback(async () => {
    if (!deckId || !totalSlides) return;
    setLoading(true);
    try {
      const saved = await progressRepo.get(cohortId, deckId);
      const currentSlide = saved?.slideNumber ?? 0;
      const result = await timingRepo.computePace(
        cohortId,
        deckId,
        totalSlides,
        currentSlide
      );
      setEstimate(result);
      if (result) {
        setMessage(
          `Pace: ${(result.averageMsPerSlide / 1000).toFixed(1)}s/slide. ${result.confidence} confidence (${result.sampleSize} samples).`
        );
      } else {
        setMessage('No timing data yet. Navigate through slides to start tracking.');
      }
    } catch (err) {
      setMessage('Error computing pace: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId, deckId, totalSlides]);

  useEffect(() => {
    if (!deckId || !totalSlides) return;
    computeEstimate();
  }, [cohortId, deckId, totalSlides, computeEstimate]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId && payload.deckId === deckId) {
        computeEstimate();
      }
    });
  }, [cohortId, deckId, computeEstimate]);

  const formatMinutes = (minutes: number): string => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const confidenceColor = (conf: string): string => {
    switch (conf) {
      case 'high':
        return 'text-brand-900';
      case 'moderate':
        return 'text-brand-600';
      case 'rough':
        return 'text-brand-400';
      default:
        return 'text-brand-600';
    }
  };

  if (!deckId) return null;

  return (
    <div className="bg-white p-6 rounded-lg shadow mt-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Pace & Completion Estimator</h2>
          <p className="text-sm text-brand-600">
            Auto-estimates completion time based on your slide timing
          </p>
        </div>
      </div>

      {/* Results */}
      {estimate ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="p-4 bg-white rounded border border-brand-200">
              <p className="text-xs text-brand-500 uppercase">Estimated Time Left</p>
              <p className="text-2xl font-bold text-brand-900 font-mono">
                {formatMinutes(estimate.estimatedRemainingMinutes)}
              </p>
            </div>
            <div className="p-4 bg-white rounded border border-brand-200">
              <p className="text-xs text-brand-500 uppercase">Slides Remaining</p>
              <p className="text-2xl font-bold text-brand-900 font-mono">
                {estimate.estimatedRemainingSlides}
              </p>
            </div>
            <div className="p-4 bg-white rounded border border-brand-200">
              <p className="text-xs text-brand-500 uppercase">Avg Time per Slide</p>
              <p className="text-2xl font-bold text-brand-900 font-mono">
                {(estimate.averageMsPerSlide / 1000).toFixed(1)}s
              </p>
            </div>
          </div>
          <div className="mt-4 p-3 rounded border border-brand-200 bg-white">
            <p className="text-xs font-medium text-brand-700 mb-1">
              Confidence:{" "}
              <span className={`font-bold ${confidenceColor(estimate.confidence)}`}>
                {estimate.confidence}
              </span>
            </p>
            <p className="text-xs text-brand-600">
              Based on {estimate.sampleSize} timed slide event(s).
              {estimate.confidence === 'rough'
                ? 'Navigate through more slides for a more accurate estimate.'
                : estimate.confidence === 'moderate'
                ? 'Getting clearer — keep teaching.'
                : 'Reliable estimate.'}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="text-center py-8">
            <p className="text-brand-600">No timing data yet.</p>
            <p className="text-xs text-brand-400 mt-2">
              Navigate through slides (arrow keys, space, clicker) and we'll
              automatically estimate your completion time.
            </p>
          </div>
        </>
      )}

      {message && !loading && (
        <p className="mt-4 text-brand-600 text-sm">{message}</p>
      )}
    </div>
  );
}
