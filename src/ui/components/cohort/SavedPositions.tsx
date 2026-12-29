import { useState, useEffect, useCallback } from 'react';
import type { Progress } from '../../../domain/progress/progress.entity';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';

const progressRepo = new ProgressRepositoryIpc();

interface SavedPositionsProps {
  cohortId: string | null;
  onResume: (deckId: string, slideNumber: number) => void;
}

export function SavedPositions({ cohortId, onResume }: SavedPositionsProps) {
  const [positions, setPositions] = useState<Progress[]>([]);
  const [message, setMessage] = useState('');

  const loadPositions = useCallback(async () => {
    if (!cohortId) return;
    try {
      const data = await progressRepo.listByCohort(cohortId);
      setPositions(data);
    } catch (err) {
      setMessage('Error loading saved positions: ' + (err as Error).message);
    }
  }, [cohortId]);

  useEffect(() => {
    loadPositions();
  }, [loadPositions]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId) {
        loadPositions();
      }
    });
  }, [cohortId, loadPositions]);

  const resumePosition = async (deckId: string, slideNumber: number) => {
    onResume(deckId, slideNumber);
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow mt-8">
      <h2 className="text-xl font-semibold mb-4">Your Saved Stopping Points</h2>
      <p className="text-brand-600 mb-4">
        Click Resume to open a deck at where this cohort last stopped.
      </p>
      {positions.length === 0 ? (
        <p className="text-brand-600 text-center py-8">
          No saved positions yet. Start tracking to save where each cohort stops.
        </p>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left">Deck</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Slide</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Saved At</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((p) => (
              <tr key={p.id} className="hover:bg-brand-50">
                <td className="border border-brand-200 px-4 py-2 font-mono text-sm">
                  {p.deckId}
                </td>
                <td className="border border-brand-200 px-4 py-2">
                  <span className="text-brand-900 font-bold">{p.slideNumber}</span>
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm text-brand-500">
                  {p.updatedAt}
                </td>
                <td className="border border-brand-200 px-4 py-2">
                  <button
                    onClick={() => resumePosition(p.deckId, p.slideNumber)}
                    className="bg-brand-900 text-white px-4 py-1.5 rounded hover:bg-brand-800 text-sm transition"
                  >
                    Resume
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
