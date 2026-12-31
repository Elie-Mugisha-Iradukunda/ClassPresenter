import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { formatMinutes } from '../../utils/format';
import { ClockIcon, PlayIcon } from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

interface PaceRow {
  cohort: Cohort;
  deck: Deck;
  slideNumber: number;
  estimate: PaceEstimate | null;
}

interface PaceOverviewTabProps {
  onPresentDeck: (deckId: string, cohortId: string) => void;
}

export function PaceOverviewTab({ onPresentDeck }: PaceOverviewTabProps) {
  const [rows, setRows] = useState<PaceRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cohorts = await cohortRepo.list();
      const all: PaceRow[] = [];
      await Promise.all(
        cohorts.map(async (cohort) => {
          const [decks, progressList] = await Promise.all([
            deckRepo.listByCohort(cohort.id),
            progressRepo.listByCohort(cohort.id),
          ]);
          const progressMap = new Map(progressList.map((p) => [p.deckId, p.slideNumber]));
          await Promise.all(
            decks.map(async (deck) => {
              const slideNumber = progressMap.get(deck.id) ?? 0;
              const estimate =
                deck.totalSlides > 0
                  ? await timingRepo.computePace(cohort.id, deck.id, deck.totalSlides, slideNumber)
                  : null;
              all.push({ cohort, deck, slideNumber, estimate });
            })
          );
        })
      );
      all.sort((a, b) => a.cohort.name.localeCompare(b.cohort.name) || a.deck.name.localeCompare(b.deck.name));
      setRows(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged(() => {
      void load();
    });
  }, [load]);

  return (
    <div className="flex-1 overflow-y-auto bg-canvas p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-fg flex items-center gap-2">
            <ClockIcon className="w-5 h-5 text-purple" />
            Pace &amp; Completion Overview
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Track progress and estimated time remaining across every cohort and deck.
          </p>
        </div>

        <div className="bg-surface rounded-xl border border-line overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-sm text-faint">Calculating pace estimates…</div>
          ) : rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted">
              No course materials imported yet. Add PDFs inside a cohort to see pace estimates.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-surface-2 border-b border-line text-xs text-muted uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Cohort</th>
                  <th className="px-4 py-2.5 text-left font-medium">Material</th>
                  <th className="px-4 py-2.5 text-left font-medium">Progress</th>
                  <th className="px-4 py-2.5 text-left font-medium">Avg / Slide</th>
                  <th className="px-4 py-2.5 text-left font-medium">Est. Left</th>
                  <th className="px-4 py-2.5 text-left font-medium">Confidence</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map(({ cohort, deck, slideNumber, estimate }) => {
                  const pct =
                    deck.totalSlides > 0
                      ? Math.min(100, Math.round((slideNumber / deck.totalSlides) * 100))
                      : 0;
                  return (
                    <tr key={`${cohort.id}-${deck.id}`} className="hover:bg-surface-2/80">
                      <td className="px-4 py-3 font-medium text-fg">{cohort.name}</td>
                      <td className="px-4 py-3 text-fg-soft truncate max-w-[220px]">{deck.name}</td>
                      <td className="px-4 py-3 min-w-[140px]">
                        <div className="flex items-center justify-between text-xs text-muted mb-1 tabular-nums">
                          <span>
                            {slideNumber} / {deck.totalSlides || '—'}
                          </span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                          <div className="h-full rounded-full bg-accent-600" style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-fg-soft">
                        {estimate ? `${(estimate.averageMsPerSlide / 1000).toFixed(1)}s` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-fg">
                        {estimate ? formatMinutes(estimate.estimatedRemainingMinutes) : 'No timing data'}
                      </td>
                      <td className="px-4 py-3">
                        {estimate ? (
                          <span className="text-[11px] capitalize px-2 py-0.5 rounded-full bg-surface-3 text-fg-soft">
                            {estimate.confidence} ({estimate.sampleSize})
                          </span>
                        ) : (
                          <span className="text-xs text-faint">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onPresentDeck(deck.id, cohort.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-white text-xs font-medium hover:bg-accent-600 transition"
                        >
                          <PlayIcon className="w-3 h-3" />
                          Present
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
