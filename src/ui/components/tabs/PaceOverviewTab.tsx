import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { formatMinutes } from '../../utils/format';
import { ClockIcon, PlayIcon } from '../common/Icons';
import { DurationValue } from '../common/DurationValue';
import { HelpTip } from '../common/HelpTip';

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

function StatTile({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3.5">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1 text-xl font-semibold tabular-nums ${accent ? 'text-accent-600' : 'text-fg'}`}>
        {value}
      </p>
    </div>
  );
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
      all.sort(
        (a, b) =>
          a.cohort.name.localeCompare(b.cohort.name) || a.deck.name.localeCompare(b.deck.name)
      );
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

  const groups = useMemo(() => {
    const map = new Map<string, { cohort: Cohort; rows: PaceRow[] }>();
    for (const row of rows) {
      const existing = map.get(row.cohort.id);
      if (existing) existing.rows.push(row);
      else map.set(row.cohort.id, { cohort: row.cohort, rows: [row] });
    }
    return [...map.values()];
  }, [rows]);

  const totalMinutes = rows.reduce((sum, r) => sum + (r.estimate?.estimatedRemainingMinutes ?? 0), 0);
  const trackedCount = rows.filter((r) => r.estimate).length;

  return (
    <div className="flex-1 overflow-y-auto bg-canvas p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-fg">
            <ClockIcon className="w-5 h-5 text-purple" />
            Pace &amp; Completion
            <HelpTip label="How these estimates work">
              Estimated time left = average time per slide × slides remaining, computed from each
              slide's dwell time while presenting, then summed across materials. Confidence grows
              with the number of slides presented: rough (under 5), moderate (5–19), high (20+).
            </HelpTip>
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Estimated time remaining across every tracked material, grouped by cohort.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile label="Total time left" value={formatMinutes(totalMinutes)} accent />
          <StatTile label="Materials" value={String(rows.length)} />
          <StatTile label="With estimates" value={String(trackedCount)} />
          <StatTile label="Cohorts" value={String(groups.length)} />
        </div>

        {loading ? (
          <div className="rounded-xl border border-line bg-surface py-12 text-center text-sm text-faint">
            Calculating pace estimates…
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface py-12 text-center text-sm text-muted">
            No course materials imported yet. Add PDFs inside a cohort to see pace estimates.
          </div>
        ) : (
          <div className="space-y-4">
            {groups.map(({ cohort, rows: cohortRows }) => {
              const cohortMinutes = cohortRows.reduce(
                (sum, r) => sum + (r.estimate?.estimatedRemainingMinutes ?? 0),
                0
              );
              const hasEstimates = cohortRows.some((r) => r.estimate);
              return (
                <section key={cohort.id} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-sky-solid text-[11px] font-semibold text-white">
                        {cohort.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="truncate text-sm font-semibold text-fg">{cohort.name}</span>
                      <span className="shrink-0 rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-medium text-muted">
                        {cohort.type}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-muted">
                      {hasEstimates ? `≈ ${formatMinutes(cohortMinutes)} left` : 'no timing yet'}
                    </span>
                  </header>

                  <table className="w-full text-sm">
                    <thead className="bg-surface-2 text-xs uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-4 py-2 text-left font-medium">Material</th>
                        <th className="px-4 py-2 text-left font-medium">Progress</th>
                        <th className="px-4 py-2 text-left font-medium">Avg / Slide</th>
                        <th className="px-4 py-2 text-left font-medium">Est. Left</th>
                        <th className="px-4 py-2 text-left font-medium">Confidence</th>
                        <th className="px-4 py-2 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {cohortRows.map(({ deck, slideNumber, estimate }) => {
                        const pct =
                          deck.totalSlides > 0
                            ? Math.min(100, Math.round((slideNumber / deck.totalSlides) * 100))
                            : 0;
                        return (
                          <tr key={deck.id} className="hover:bg-surface-2/80">
                            <td className="max-w-[220px] truncate px-4 py-3 text-fg-soft">{deck.name}</td>
                            <td className="min-w-[140px] px-4 py-3">
                              <div className="mb-1 flex items-center justify-between text-xs tabular-nums text-muted">
                                <span>
                                  {slideNumber} / {deck.totalSlides || '—'}
                                </span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                                <div className="h-full rounded-full bg-accent-600" style={{ width: `${pct}%` }} />
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-fg-soft">
                              {estimate ? `${(estimate.averageMsPerSlide / 1000).toFixed(1)}s` : '—'}
                            </td>
                            <td className="px-4 py-3 text-xs font-medium text-fg">
                              {estimate ? (
                                <DurationValue minutes={estimate.estimatedRemainingMinutes} />
                              ) : (
                                <span className="font-normal text-faint">No timing data</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {estimate ? (
                                <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] capitalize text-fg-soft">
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
                                className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-white transition hover:bg-accent-600"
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
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
