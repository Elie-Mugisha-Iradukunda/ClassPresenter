import type { ReactNode } from 'react';
import { useTheme, type ThemeMode } from '../../theme/ThemeProvider';
import { useT } from '../../../i18n/LanguageProvider';
import type { TranslationKey } from '../../../i18n';
import { MonitorIcon, MoonIcon, SunIcon } from './Icons';

const OPTIONS: Array<{ mode: ThemeMode; labelKey: TranslationKey; icon: ReactNode }> = [
  { mode: 'light', labelKey: 'theme.light', icon: <SunIcon className="w-3.5 h-3.5" /> },
  { mode: 'dark', labelKey: 'theme.dark', icon: <MoonIcon className="w-3.5 h-3.5" /> },
  { mode: 'system', labelKey: 'theme.system', icon: <MonitorIcon className="w-3.5 h-3.5" /> },
];

export function ThemeToggle() {
  const { mode, setMode } = useTheme();
  const { t } = useT();

  return (
    <div
      role="group"
      aria-label={t('theme.aria')}
      className="inline-flex items-center rounded-md bg-surface-3 p-0.5 app-no-drag"
    >
      {OPTIONS.map((option) => {
        const active = mode === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            onClick={() => setMode(option.mode)}
            title={`${t('theme.aria')}: ${t(option.labelKey)}`}
            aria-label={`${t(option.labelKey)} ${t('theme.aria')}`}
            aria-pressed={active}
            className={`flex h-6 w-6 items-center justify-center rounded transition ${
              active ? 'bg-surface text-fg shadow-xs' : 'text-muted hover:text-fg'
            }`}
          >
            {option.icon}
          </button>
        );
      })}
    </div>
  );
}
