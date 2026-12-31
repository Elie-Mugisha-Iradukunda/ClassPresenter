import { useEffect, useState } from 'react';
import type { DisplayInfo, PresentationWindowMode } from '../../../types/electron-api';
import { ExternalWindowIcon, FullscreenIcon, PlayIcon } from '../common/Icons';

interface PresentationModeModalProps {
  open: boolean;
  deckName: string;
  onClose: () => void;
  onSelectMode: (mode: PresentationWindowMode, displayId?: number) => void;
}

export function PresentationModeModal({
  open,
  deckName,
  onClose,
  onSelectMode,
}: PresentationModeModalProps) {
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [selectedDisplayId, setSelectedDisplayId] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    window.electronAPI
      .listDisplays()
      .then((list) => {
        if (cancelled) return;
        setDisplays(list);
        const firstExternal = list.find((d) => !d.isPrimary);
        setSelectedDisplayId(firstExternal?.id);
      })
      .catch((err) => {
        console.error('[PresentationModeModal] Failed to list displays:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  const externals = displays.filter((d) => !d.isPrimary);
  const hasExternal = externals.length > 0;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-surface rounded-2xl border border-line shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-line flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-fg">Start Presentation</h2>
            <p className="text-xs text-muted truncate mt-0.5">{deckName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-md text-faint hover:bg-surface-3 hover:text-fg-soft flex items-center justify-center"
            aria-label="Close"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 12 12">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Display detection banner */}
          <div
            className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
              loading
                ? 'bg-surface-2 border-line text-muted'
                : hasExternal
                ? 'bg-success-soft border-success-border text-success'
                : 'bg-surface-2 border-line text-muted'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                loading ? 'bg-faint' : hasExternal ? 'bg-success-solid' : 'bg-faint'
              }`}
            />
            {loading
              ? 'Checking connected displays…'
              : hasExternal
              ? `External display detected: ${externals.map((d) => `${d.label} (${d.width}×${d.height})`).join(', ')}`
              : 'No external display / projector detected. Connect HDMI/VGA for dual-screen mode.'}
          </div>

          {/* External display picker when multiple external monitors exist */}
          {externals.length > 1 && (
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">
                Target projector / monitor
              </label>
              <select
                value={selectedDisplayId ?? externals[0].id}
                onChange={(e) => setSelectedDisplayId(Number(e.target.value))}
                className="w-full border border-line-strong rounded-lg px-3 py-1.5 text-xs bg-surface text-fg focus:border-accent-600 focus:outline-none"
              >
                {externals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label} ({d.width}×{d.height})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Mode options */}
          <div className="space-y-2.5">
            {hasExternal ? (
              <>
                <button
                  type="button"
                  onClick={() => onSelectMode('dual', selectedDisplayId)}
                  className="w-full text-left p-3.5 rounded-xl border-2 border-accent-600 bg-sky-soft/60 hover:bg-sky-soft transition flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-accent-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <ExternalWindowIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-fg">
                        Presenter View (Dual-Screen)
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent-600 text-white">
                        Recommended
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-0.5">
                      Projector shows only the clean slide. Your laptop shows current, previous &amp; next slides, speaker notes, timer, and controls.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('single-external', selectedDisplayId)}
                  className="w-full text-left p-3 rounded-xl border border-line hover:border-line-strong hover:bg-surface-2 transition flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-surface-3 text-fg-soft flex items-center justify-center shrink-0 mt-0.5">
                    <FullscreenIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">Projector Only (Single Screen)</p>
                    <p className="text-xs text-muted mt-0.5">
                      Clean fullscreen slide on the external display. Controls hidden by default (press C to show).
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('single')}
                  className="w-full text-left p-3 rounded-xl border border-line hover:border-line-strong hover:bg-surface-2 transition flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-surface-3 text-fg-soft flex items-center justify-center shrink-0 mt-0.5">
                    <PlayIcon className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">This Screen Only</p>
                    <p className="text-xs text-muted mt-0.5">
                      Fullscreen slide on your primary display. Controls hidden by default (press C to show).
                    </p>
                  </div>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSelectMode('single')}
                  className="w-full text-left p-3.5 rounded-xl border-2 border-primary bg-surface-2 hover:bg-surface-3/80 transition flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center shrink-0 mt-0.5">
                    <FullscreenIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-fg">Fullscreen Presentation</p>
                    <p className="text-xs text-muted mt-0.5">
                      Clean slide filling the screen. Controls are hidden by default — press <strong>C</strong> to toggle controls, <strong>Esc</strong> to exit.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectMode('practice')}
                  className="w-full text-left p-3 rounded-xl border border-line hover:border-accent-600/60 hover:bg-sky-soft/40 transition flex items-start gap-3"
                >
                  <span className="w-9 h-9 rounded-lg bg-sky-soft text-sky flex items-center justify-center shrink-0 mt-0.5">
                    <ExternalWindowIcon className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="text-sm font-medium text-fg">Practice Presenter View</p>
                    <p className="text-xs text-muted mt-0.5">
                      Rehearse with current, previous &amp; next previews, speaker notes, timer, and controls on this screen.
                    </p>
                  </div>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
