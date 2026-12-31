import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useT } from '../../../i18n/LanguageProvider';

interface HelpTipProps {
  /** The explanation shown in the popover. */
  children: ReactNode;
  /** Accessible label for the trigger (defaults to a translated "How this works"). */
  label?: string;
  /** Popover placement relative to the trigger. */
  side?: 'top' | 'bottom';
  className?: string;
}

/**
 * A small "?" affordance that reveals a short, plain-language explanation of a
 * complex widget. Opens on hover or keyboard focus; also toggles on click/tap.
 */
export function HelpTip({ children, label, side = 'bottom', className = '' }: HelpTipProps) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const ariaLabel = label ?? t('help.defaultLabel');

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span
      ref={ref}
      className={`relative inline-flex align-middle ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        onFocus={() => setOpen(true)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-line-strong text-[10px] font-bold leading-none text-muted transition hover:border-fg hover:text-fg focus:border-fg focus:text-fg focus:outline-none"
      >
        ?
      </button>

      {open && (
        <span
          role="tooltip"
          className={`absolute left-1/2 z-40 w-64 -translate-x-1/2 rounded-lg border border-line bg-surface p-3 text-left text-[11px] font-normal normal-case leading-relaxed tracking-normal text-muted shadow-lg ${
            side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {children}
        </span>
      )}
    </span>
  );
}
