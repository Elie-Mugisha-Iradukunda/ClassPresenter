import { LogoMark } from '../ui/components/common/Logo';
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
      className="relative flex h-screen w-screen select-none flex-col items-center justify-center overflow-hidden bg-canvas"
    >
      {/* Soft accent glow behind the mark, matching the app's accent colour */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 h-72 w-72 rounded-full bg-accent-500/20 blur-3xl"
      />

      <div className="relative flex flex-col items-center">
        <LogoMark size={72} title="" className="drop-shadow-sm" />
        <h1 className="mt-4 text-lg font-semibold tracking-tight text-fg">{t('splash.title')}</h1>
        <p className="mt-1 text-[13px] text-muted">{t('splash.tagline')}</p>
      </div>

      <div className="relative mt-6 w-56">
        <div className="h-1 w-full overflow-hidden rounded-full bg-surface-3">
          <div className="h-full w-1/3 animate-splash-bar rounded-full bg-accent-500" />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-faint">
          <span>{t('splash.starting')}</span>
          <span className="tabular-nums">v{version}</span>
        </div>
      </div>
    </div>
  );
}
