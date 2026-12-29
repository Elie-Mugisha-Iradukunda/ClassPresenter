import { useState, useEffect, useCallback } from 'react';
import type { Progress } from '../../../domain/progress/progress.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { formatRelativeTime } from '../../utils/format';
import { FilePdfIcon, PlayIcon } from '../common/Icons';

const progressRepo = new ProgressRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

interface SavedPositionsProps {
  cohortId: string | null;
  onResume: (deckId: string, slideNumber: number) => void;
}

export function SavedPositions({ cohortId, onResume }: SavedPositionsProps) {
  const [positions, setPositions] = useState<Progress[]>([]);
  const [decksById, setDecksById] = useState<Record<string, Deck>>({});
  const [message, setMessage] = useState('');

  const loadPositions = useCallback(async () => {
    if (!cohortId) return;
    try {
      const [data, decks] = await Promise.all([
        progressRepo.listByCohort(cohortId),
        deckRepo.listByCohort(cohortId),
      ]);
      setPositions(data);
      const map: Record<string, Deck> = {};
      for (const d of decks) {
        map[d.id] = d;
      }
      setDecksById(map);
    } catch (err) {
      setMessage('Error loading saved positions: ' + (err as Error).message);
    }
  }, [cohortId]);

  useEffect(() => {
    void loadPositions();
  }, [loadPositions]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId) {
        void loadPositions();
      }
    });
  }, [cohortId, loadPositions]);

  return (
    <div className="bg-white rounded-xl border border-[#d8e0ea] p-5">
      <h2 className="text-base font-semibold text-slate-900">Saved Stopping Points</h2>
      <p className="text-xs text-slate-500 mt-0.5 mb-4">
        Jump straight back to where this cohort stopped in any PDF.
      </p>
      {positions.length === 0 ? (
        <p className="text-xs text-slate-500 text-center py-6 bg-[#f8fafc] rounded-lg border border-dashed border-[#cbd5e1]">
          No saved stopping points yet. Open a PDF to start automatic tracking.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {positions.map((p) => {
            const deck = decksById[p.deckId];
            const total = deck?.totalSlides ?? 0;
            return (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded bg-red-50 text-[#dc2626] flex items-center justify-center shrink-0">
                    <FilePdfIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {deck?.name ?? p.deckId}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Slide <span className="font-semibold text-slate-800">{p.slideNumber}</span>
                      {total > 0 ? ` / ${total}` : ''} · {formatRelativeTime(p.updatedAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onResume(p.deckId, p.slideNumber)}
                  className="inline-flex items-center gap-1 bg-[#0f172a] text-white px-3 py-1.5 rounded-md hover:bg-accent-600 text-xs font-medium transition shrink-0"
                >
                  <PlayIcon className="w-3 h-3" />
                  Resume
                </button>
              </div>
            );
          })}
        </div>
      )}
      {message && <p className="mt-3 text-xs text-red-600">{message}</p>}
    </div>
  );
}
