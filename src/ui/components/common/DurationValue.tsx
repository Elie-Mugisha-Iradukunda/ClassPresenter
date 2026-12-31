import { useEffect, useRef, useState } from 'react';
import { formatMinutes, toDurationBreakdown } from '../../utils/format';
import { useT } from '../../../i18n/LanguageProvider';

interface DurationValueProps {
  minutes: number;
  className?: string;
}

/**
 * An estimated duration that expands on click into a minutes / hours / days
 * breakdown with a one-line explanation of how it is calculated.
 */
export function DurationValue({ minutes, className = '' }: DurationValueProps) {
  const { t } = useT();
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
        title={t('duration.clickTitle')}
        className={`underline decoration-dotted underline-offset-2 hover:text-fg transition ${className}`}
      >
        {t('duration.left', { time: formatMinutes(minutes) })}
      </button>

      {open && (
        <div
          role="dialog"
          className="absolute left-0 z-30 mt-1 w-56 rounded-lg border border-line bg-surface p-3 text-left shadow-lg"
        >
          <p className="mb-1.5 text-[11px] font-semibold text-fg">{t('duration.title')}</p>
          <dl className="space-y-0.5 text-xs tabular-nums text-muted">
            <div className="flex justify-between">
              <dt>{t('duration.minutes')}</dt>
              <dd className="text-fg-soft">
                {b.minutes.toLocaleString()} {t('duration.unitMin')}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>{t('duration.hours')}</dt>
              <dd className="text-fg-soft">
                {b.hours} {t('duration.unitHours')}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>{t('duration.days')}</dt>
              <dd className="text-fg-soft">
                {b.days} {t('duration.unitDays')}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-[11px] leading-snug text-faint">{t('duration.help')}</p>
        </div>
      )}
    </div>
  );
}
