import { useCallback, useEffect, useState } from 'react';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { formatRelativeTime } from '../../utils/format';
import { FilePdfIcon, PlayIcon } from '../common/Icons';
import { DurationValue } from '../common/DurationValue';
import { HelpTip } from '../common/HelpTip';

const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

interface MaterialsOverviewProps {
  cohortId: string;
  onPresent: (deckId: string) => void;
}

interface Row {
  deck: Deck;
  slide: number;
  updatedAt: string | null;
  estimate: PaceEstimate | null;
}

/**
 * Light, read-only materials list for the cohort Overview: each material shows
 * its progress / saved stop point and estimated time left, with a Resume action.
 */
export function MaterialsOverview({ cohortId, onPresent }: MaterialsOverviewProps) {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [decks, progressList] = await Promise.all([
        deckRepo.listByCohort(cohortId),
        progressRepo.listByCohort(cohortId),
      ]);
      const progressByDeck = new Map(progressList.map((p) => [p.deckId, p]));

      const out: Row[] = [];
      for (const deck of decks) {
        const progress = progressByDeck.get(deck.id);
        const slide = progress?.slideNumber ?? 0;
        const estimate =
          deck.totalSlides > 0
            ? await timingRepo.computePace(cohortId, deck.id, deck.totalSlides, slide)
            : null;
        out.push({ deck, slide, updatedAt: progress?.updatedAt ?? null, estimate });
      }
      out.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
      setRows(out);
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId) void load();
    });
  }, [cohortId, load]);

  return (
    <section className="bg-surface rounded-xl border border-line p-5">
      <div className="mb-3">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold text-fg">
          Course materials
          <HelpTip label="About this list">
            Progress is the stop point saved from your last presentation. Time left is estimated from
            your average pace across presentations of each material — click a time to see minutes,
            hours and days.
          </HelpTip>
        </h2>
        <p className="text-xs text-muted mt-0.5">
          Where this cohort stopped and how much time is left in each material.
        </p>
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs text-faint">Loading materials…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong bg-surface-2 py-6 text-center text-xs text-muted">
          No materials yet. Import a PDF under <strong>Materials</strong>.
        </p>
      ) : (
        <div className="divide-y divide-line">
          {rows.map(({ deck, slide, updatedAt, estimate }) => {
            const pct =
              deck.totalSlides > 0 ? Math.min(100, Math.round((slide / deck.totalSlides) * 100)) : 0;
            return (
              <div key={deck.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-9 w-8 shrink-0 items-center justify-center rounded bg-danger-soft text-danger">
                  <FilePdfIcon className="w-4 h-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{deck.name}</p>
                  <p className="text-xs tabular-nums text-muted">
                    {slide > 0 ? `Slide ${slide}` : 'Not started'}
                    {deck.totalSlides > 0 ? ` / ${deck.totalSlides}` : ''}
                    {updatedAt ? ` · ${formatRelativeTime(updatedAt)}` : ''}
                  </p>
                  {deck.totalSlides > 0 && (
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full bg-accent-600" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>

                {estimate && (
                  <div className="hidden shrink-0 text-xs text-muted sm:block">
                    <DurationValue minutes={estimate.estimatedRemainingMinutes} />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onPresent(deck.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white transition hover:bg-accent-600"
                >
                  <PlayIcon className="w-3 h-3" />
                  {slide > 0 ? 'Resume' : 'Start'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
