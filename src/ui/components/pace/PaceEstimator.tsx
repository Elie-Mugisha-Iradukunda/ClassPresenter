import { useState, useEffect, useCallback } from 'react';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';

const timingRepo = new TimingEventRepositoryIpc();
const cohortRepo = new CohortRepositoryIpc();

interface PaceEstimatorProps {
  cohortId: string;
}

export function PaceEstimator({ cohortId }: PaceEstimatorProps) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [deckId, setDeckId] = useState('');
  const [totalSlides, setTotalSlides] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);
  [false];
  const [estimate, setEstimate] = useState<PaceEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadCohorts();
  }, []);

  const loadCohorts = useCallback(async () => {
    try {
      const data = await cohortRepo.list();
      setCohorts(data);
    } catch (err) {
      setMessage('Error loading cohorts: ' + (err as Error).message);
    }
  }, [cohortRepo]);

  const computeEstimate = useCallback(async () => {
    if (!deckId || !totalSlides || !currentSlide) {
      setMessage('Please enter deck ID, total slides, and current slide.');
      return;
    }
    setLoading(true);
    try {
      const result = await timingRepo.computePace(
        cohortId,
        deckId,
        totalSlides,
        currentSlide
      );
      setEstimate(result);
      if (result) {
        setMessage(
          `Pace: ${result.averageMsPerSlide.toFixed(0)}ms/slide. ${result.confidence} confidence (${result.sampleSize} samples).`
        );
      } else {
        setMessage('No timing data yet. Record some slide changes first.');
      }
    } catch (err) {
      setMessage('Error computing pace: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId, deckId, totalSlides, currentSlide, timingRepo]);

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

  return (
    <div className="bg-white p-6 rounded-lg shadow mt-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-brand-900">Pace & Completion Estimator</h2>
        <p className="text-sm text-brand-600">
          Estimate when this cohort will finish based on timing data
        </p>
      </div>

      {/* Inputs */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium mb-1">Cohort</label>
          <select
            className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
            value={cohortId}
            onChange={(e) => setDeckId('')}
          >
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Deck ID</label>
          <input
            type="text"
            className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
            value={deckId}
            onChange={(e) => setDeckId(e.target.value)}
            placeholder="e.g., deck-java-101"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Total Slides</label>
          <input
            type="number"
            min="1"
            className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
            value={totalSlides}
            onChange={(e) => setTotalSlides(parseInt(e.target.value) || 0)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Current Slide</label>
          <input
            type="number"
            min="0"
            className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
            value={currentSlide}
            onChange={(e) => setCurrentSlide(parseInt(e.target.value) || 0)}
          />
        </div>
      </div>

      <button
        onClick={computeEstimate}
        disabled={loading || !deckId || !totalSlides}
        className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 disabled:opacity-50 transition"
      >
        {loading ? 'Computing...' : 'Compute Pace Estimate'}
      </button>

      {/* Results */}
      {estimate && (
        <div className="mt-6 p-6 bg-brand-50 border border-brand-200 rounded-lg">
          <h3 className="text-sm font-semibold text-brand-900 mb-4">
            Completion Estimate
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
                ? 'Collect more data for a more accurate estimate.'
                : estimate.confidence === 'moderate'
                ? 'Getting clearer — keep tracking.'
                : 'Reliable estimate.'}
            </p>
          </div>
        </div>
      )}

      {!estimate && loading && (
        <p className="mt-4 text-brand-600 text-sm">Computing...</p>
      )}

      {message && !loading && (
        <p className="mt-4 text-brand-600 text-sm">{message}</p>
      )}
    </div>
  );
}
