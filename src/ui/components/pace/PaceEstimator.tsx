import { useState, useEffect, useCallback } from 'react';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';

const timingRepo = new TimingEventRepositoryIpc();

interface PaceEstimatorProps {
  cohortId: string;
  deckId: string;
}

export function PaceEstimator({ cohortId, deckId }: PaceEstimatorProps) {
  const [estimate, setEstimate] = useState<PaceEstimate | null>(null);
  const [totalSlides, setTotalSlides] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const computeEstimate = useCallback(async () => {
    if (!deckId || !totalSlides) return;
    setLoading(true);
    try {
      const result = await timingRepo.computePace(
        cohortId,
        deckId,
        totalSlides,
        0 // currentSlide — will be derived from timing events
      );
      setEstimate(result);
      if (result) {
        setMessage(
          `Pace: ${result.averageMsPerSlide.toFixed(0)}ms/slide. ${result.confidence} confidence (${result.sampleSize} samples).`
        );
      } else {
        setMessage('No timing data yet. Navigate through slides to start tracking.');
      }
    } catch (err) {
      setMessage('Error computing pace: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId, deckId, totalSlides, timingRepo]);

  useEffect(() => {
    if (!deckId) return;
    computeEstimate();
  }, [cohortId, deckId, totalSlides, computeEstimate]);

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

      {/* One-time setup: total slides */}
      <div className="mb-6 p-4 bg-brand-50 border border-brand-200 rounded-lg">
        <h3 className="text-sm font-semibold text-brand-900 mb-3">Deck Setup</h3>
        <div className="flex gap-4">
          <div>
            <label className="block text-xs font-medium text-brand-700 mb-1">
              Total Slides in Deck
            </label>
            <input
              type="number"
              min="1"
              className="w-32 border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={totalSlides || ''}
              onChange={(e) => setTotalSlides(parseInt(e.target.value) || 0)}
              placeholder="e.g., 45"
            />
            <p className="text-xs text-brand-500 mt-1">
              Set once per deck. We'll track your pace automatically.
            </p>
          </div>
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
