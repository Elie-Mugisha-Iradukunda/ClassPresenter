import { useState, useEffect, useCallback, type DragEvent } from 'react';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { FilePdfIcon, PlayIcon, TrashIcon, UploadIcon } from '../common/Icons';
import { DurationValue } from '../common/DurationValue';
import { HelpTip } from '../common/HelpTip';

const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const timingRepo = new TimingEventRepositoryIpc();

interface DeckManagerProps {
  cohortId: string;
  selectedDeckId?: string | null;
  onSelectDeck?: (deckId: string, totalSlides: number) => void;
  onPresent: (deckId: string) => void;
  onDeckAdded?: (deck: Deck) => void;
}

export function DeckManager({
  cohortId,
  selectedDeckId,
  onSelectDeck,
  onPresent,
  onDeckAdded,
}: DeckManagerProps) {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});
  const [paceMap, setPaceMap] = useState<Record<string, PaceEstimate | null>>({});
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const showTempMessage = useCallback((msg: string) => {
    setMessage(msg);
    setTimeout(() => {
      setMessage((prev) => (prev === msg ? '' : prev));
    }, 3500);
  }, []);

  const loadDecks = useCallback(async () => {
    try {
      const [cohortDecks, progList] = await Promise.all([
        deckRepo.listByCohort(cohortId),
        progressRepo.listByCohort(cohortId),
      ]);
      setDecks(cohortDecks);
      const map: Record<string, number> = {};
      for (const p of progList) {
        map[p.deckId] = p.slideNumber;
      }
      setProgressMap(map);
      const paces: Record<string, PaceEstimate | null> = {};
      await Promise.all(
        cohortDecks.map(async (d) => {
          paces[d.id] =
            d.totalSlides > 0
              ? await timingRepo.computePace(cohortId, d.id, d.totalSlides, map[d.id] ?? 0)
              : null;
        })
      );
      setPaceMap(paces);
      if (cohortDecks.length > 0 && !selectedDeckId && onSelectDeck) {
        onSelectDeck(cohortDecks[0].id, cohortDecks[0].totalSlides);
      }
    } catch (err) {
      showTempMessage('Error loading course materials: ' + (err as Error).message);
    }
  }, [cohortId, selectedDeckId, onSelectDeck, showTempMessage]);

  useEffect(() => {
    void loadDecks();
  }, [loadDecks]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId) {
        setProgressMap((prev) => ({ ...prev, [payload.deckId]: payload.slideNumber }));
      }
    });
  }, [cohortId]);

  const importFile = async () => {
    setImporting(true);
    try {
      const result = await deckRepo.importFile(cohortId);
      if (result.cancelled) return;
      if (result.success && result.decks && result.decks.length > 0) {
        showTempMessage(`Imported ${result.decks.length} PDF file(s).`);
        setDecks((prev) => [...prev, ...result.decks!]);
        result.decks.forEach((d) => onDeckAdded?.(d));
      } else {
        showTempMessage('No PDF files were imported.');
      }
    } catch (err) {
      showTempMessage('Error importing file: ' + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.name.toLowerCase().endsWith('.pdf')
    );
    const paths = files
      .map((f) => (f as File & { path?: string }).path)
      .filter((p): p is string => Boolean(p));

    if (paths.length === 0) {
      showTempMessage('Drop one or more .pdf files to import.');
      return;
    }

    setImporting(true);
    try {
      const result = await deckRepo.importFiles(cohortId, paths);
      if (result.success && result.decks && result.decks.length > 0) {
        showTempMessage(`Imported ${result.decks.length} PDF file(s).`);
        setDecks((prev) => [...prev, ...result.decks!]);
        result.decks.forEach((d) => onDeckAdded?.(d));
      } else {
        showTempMessage('No valid PDF files could be imported.');
      }
    } catch (err) {
      showTempMessage('Error importing dropped files: ' + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const deleteDeck = async (deckId: string, deckName: string) => {
    try {
      const success = await deckRepo.delete(deckId);
      setConfirmDeleteId(null);
      if (success) {
        setDecks((prev) => prev.filter((d) => d.id !== deckId));
        showTempMessage(`Deleted "${deckName}".`);
      } else {
        showTempMessage(`Failed to delete "${deckName}".`);
      }
    } catch (err) {
      showTempMessage(`Error deleting "${deckName}": ${(err as Error).message}`);
    }
  };

  return (
    <div
      className={`bg-surface rounded-xl border p-5 transition ${
        isDragging ? 'border-accent-600 ring-2 ring-accent-600/20 bg-sky-soft/40' : 'border-line'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => void handleDrop(e)}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-semibold text-fg">
            Course Materials
            <HelpTip label="How tracking works">
              Tracking is automatic — present a PDF and every slide change saves your stop point and
              timing. There is no start/stop button. Click Present to open it in a PDF tab.
            </HelpTip>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Drop PDFs here or import from disk. Click Present to open in a PDF tab.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void importFile()}
          disabled={importing}
          className="inline-flex items-center gap-1.5 bg-primary text-white px-3.5 py-2 rounded-lg hover:bg-primary-hover transition text-xs font-medium disabled:opacity-50"
        >
          <UploadIcon className="w-3.5 h-3.5" />
          {importing ? 'Importing…' : 'Import PDF'}
        </button>
      </div>

      {decks.length === 0 ? (
        <div className="py-8 px-4 rounded-lg border border-dashed border-line-strong bg-surface-2 text-center">
          <FilePdfIcon className="w-7 h-7 text-faint mx-auto mb-2" />
          <p className="text-sm font-medium text-fg-soft">No PDF materials yet</p>
          <p className="text-xs text-muted mt-1">
            Drag and drop PDF files here, or click Import PDF.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-[11px] uppercase tracking-wider text-muted">
              <tr>
                <th className="py-2 pr-3 text-left font-medium">File</th>
                <th className="py-2 px-3 text-left font-medium">Progress</th>
                <th className="py-2 pl-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {decks.map((d) => {
                const isSelected = selectedDeckId === d.id;
                const savedSlide = progressMap[d.id] ?? 0;
                const pace = paceMap[d.id];
                const pct =
                  d.totalSlides > 0 ? Math.min(100, Math.round((savedSlide / d.totalSlides) * 100)) : 0;
                const confirming = confirmDeleteId === d.id;

                return (
                  <tr
                    key={d.id}
                    className={`transition ${isSelected ? 'bg-sky-soft/60' : 'hover:bg-surface-2/70'}`}
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-8 rounded bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                          <FilePdfIcon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="font-medium text-fg truncate max-w-[260px]" title={d.name}>
                            {d.name}
                          </p>
                          <p className="text-[11px] text-muted tabular-nums">
                            {d.totalSlides > 0 ? `${d.totalSlides} pages` : 'Unknown pages'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 min-w-[160px]">
                      {savedSlide > 0 ? (
                        <div>
                          <div className="flex items-center justify-between text-[11px] text-muted mb-1 tabular-nums">
                            <span>
                              Slide {savedSlide}
                              {d.totalSlides > 0 ? ` / ${d.totalSlides}` : ''}
                            </span>
                            {d.totalSlides > 0 && <span>{pct}%</span>}
                          </div>
                          {d.totalSlides > 0 && (
                            <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                              <div className="h-full rounded-full bg-accent-600" style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-faint">Not started</span>
                      )}
                      {pace && (
                        <p className="mt-1 text-[11px] text-muted">
                          <DurationValue minutes={pace.estimatedRemainingMinutes} />
                          <span className="tabular-nums">
                            {' · '}
                            {(pace.averageMsPerSlide / 1000).toFixed(1)}s/slide
                          </span>
                        </p>
                      )}
                    </td>
                    <td className="py-3 pl-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {onSelectDeck && (
                          <button
                            type="button"
                            onClick={() => onSelectDeck(d.id, d.totalSlides)}
                            className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition ${
                              isSelected
                                ? 'bg-sky-soft text-sky'
                                : 'bg-surface-3 text-fg-soft hover:bg-line'
                            }`}
                          >
                            {isSelected ? 'Tracking' : 'Track'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onPresent(d.id)}
                          className="inline-flex items-center gap-1 bg-primary text-white px-3 py-1.5 rounded-md hover:bg-accent-600 text-xs font-medium transition"
                        >
                          <PlayIcon className="w-3 h-3" />
                          {savedSlide > 0 ? 'Resume' : 'Present'}
                        </button>
                        <div className="w-px h-5 bg-line mx-0.5" />
                        {confirming ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void deleteDeck(d.id, d.name)}
                              className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium hover:bg-red-700"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded bg-surface-3 text-muted text-[11px] hover:bg-line"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(d.id)}
                            className="p-1.5 rounded-md text-faint hover:text-danger hover:bg-danger-soft transition"
                            title={`Delete ${d.name}`}
                            aria-label={`Delete ${d.name}`}
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {message && (
        <p className="mt-3 text-xs text-sky bg-sky-soft/60 border border-accent-600/20 rounded-md px-3 py-1.5">
          {message}
        </p>
      )}
    </div>
  );
}
