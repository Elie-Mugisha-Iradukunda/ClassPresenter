import { useT } from '../i18n/LanguageProvider';

function readVersion(): string {
  return new URLSearchParams(window.location.search).get('version') ?? '1.0.0';
}

export function Splash() {
  const { t } = useT();
  const version = readVersion();

  return (
    <div
      role="status"
      aria-label={t('splash.aria')}
      className="relative flex h-screen w-screen select-none flex-col justify-between overflow-hidden bg-brand-900 px-8 py-7 text-brand-50"
    >
      {/* Subtle drafting grid for texture; keeps the splash brand-only */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-accent-500 opacity-20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[3px] bg-linear-to-r from-accent-500 via-accent-500/40 to-transparent"
      />

      <div className="relative flex items-start gap-4">
        {/* Presenter screen with a progress line: where every cohort stopped */}
        <svg
          viewBox="0 0 48 48"
          className="mt-0.5 h-11 w-11 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <rect
            x="4"
            y="6"
            width="40"
            height="28"
            rx="4"
            stroke="currentColor"
            strokeWidth="2.5"
          />
          <path
            d="M12 26l8-8 6 5 10-10"
            stroke="#38bdf8"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="36" cy="13" r="2.5" fill="#38bdf8" />
          <path
            d="M18 40l6-6 6 6"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div>
          <h1 className="text-[21px] font-semibold leading-tight tracking-tight">
            {t('splash.title')}
          </h1>
          <p className="mt-1 text-[13px] text-brand-400">
            {t('splash.tagline')}
          </p>
        </div>
      </div>

      <div className="relative">
        <div className="mb-2 flex items-baseline justify-between text-[11px] uppercase tracking-[0.18em] text-brand-400">
          <span>{t('splash.starting')}</span>
          <span className="normal-case tracking-normal tabular-nums">
            v{version}
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded-full bg-brand-800">
          <div className="h-full w-1/3 animate-splash-bar rounded-full bg-accent-500" />
        </div>
      </div>
    </div>
  );
}
