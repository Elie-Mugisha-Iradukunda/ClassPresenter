import { useEffect, useRef, useState } from 'react';
import { formatMinutes, toDurationBreakdown } from '../../utils/format';

interface DurationValueProps {
  minutes: number;
  className?: string;
}

/**
 * An estimated duration that expands on click into a minutes / hours / days
 * breakdown with a one-line explanation of how it is calculated.
 */
export function DurationValue({ minutes, className = '' }: DurationValueProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const b = toDurationBreakdown(minutes);

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Click for the full breakdown"
        className={`underline decoration-dotted underline-offset-2 hover:text-fg transition ${className}`}
      >
        ≈ {formatMinutes(minutes)} left
      </button>

      {open && (
        <div
          role="dialog"
          className="absolute left-0 z-30 mt-1 w-56 rounded-lg border border-line bg-surface p-3 text-left shadow-lg"
        >
          <p className="mb-1.5 text-[11px] font-semibold text-fg">Estimated time remaining</p>
          <dl className="space-y-0.5 text-xs tabular-nums text-muted">
            <div className="flex justify-between">
              <dt>Minutes</dt>
              <dd className="text-fg-soft">{b.minutes.toLocaleString()} min</dd>
            </div>
            <div className="flex justify-between">
              <dt>Hours</dt>
              <dd className="text-fg-soft">{b.hours} h</dd>
            </div>
            <div className="flex justify-between">
              <dt>Days</dt>
              <dd className="text-fg-soft">{b.days} d</dd>
            </div>
          </dl>
          <p className="mt-2 text-[11px] leading-snug text-faint">
            Average time per slide × slides remaining, from your presentation timing. More slides
            presented = a more reliable estimate.
          </p>
        </div>
      )}
    </div>
  );
}
