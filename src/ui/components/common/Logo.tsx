interface LogoMarkProps {
  /** Rendered size in pixels (the mark is square). */
  size?: number;
  className?: string;
  /** Accessible label; set to '' for decorative use next to a text name. */
  title?: string;
}

/**
 * The Class Presenter mark — a slide (with content lines) above a progress bar
 * with a marker dot: a presentation with progress. Works at any size (vector)
 * and reads on both light and dark backgrounds.
 */
export function LogoMark({ size = 40, className = '', title = 'Class Presenter' }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id="cp-logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0369a1" />
          <stop offset="1" stopColor="#38bdf8" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill="url(#cp-logo-grad)" />

      {/* Slide with content lines */}
      <rect x="13" y="12" width="38" height="23" rx="5" fill="#ffffff" />
      <rect x="18" y="18.5" width="20" height="3.2" rx="1.6" fill="#0369a1" />
      <rect x="18" y="25" width="12" height="3.2" rx="1.6" fill="#0369a1" fillOpacity="0.55" />

      {/* Progress bar with a marker dot at the saved position */}
      <rect x="13" y="43" width="38" height="8" rx="4" fill="#ffffff" fillOpacity="0.35" />
      <rect x="13" y="43" width="19" height="8" rx="4" fill="#ffffff" />
      <circle cx="32" cy="47" r="5.5" fill="#ffffff" />
    </svg>
  );
}
