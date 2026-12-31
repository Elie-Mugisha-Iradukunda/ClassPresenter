import type { ReactNode } from 'react';
import { useTheme, type ThemeMode } from '../../theme/ThemeProvider';
import { MonitorIcon, MoonIcon, SunIcon } from './Icons';

const OPTIONS: Array<{ mode: ThemeMode; label: string; icon: ReactNode }> = [
  { mode: 'light', label: 'Light', icon: <SunIcon className="w-3.5 h-3.5" /> },
  { mode: 'dark', label: 'Dark', icon: <MoonIcon className="w-3.5 h-3.5" /> },
  { mode: 'system', label: 'System', icon: <MonitorIcon className="w-3.5 h-3.5" /> },
];

export function ThemeToggle() {
  const { mode, setMode } = useTheme();

  return (
    <div
      role="group"
      aria-label="Color theme"
      className="inline-flex items-center rounded-md bg-surface-3 p-0.5 app-no-drag"
    >
      {OPTIONS.map((option) => {
        const active = mode === option.mode;
        return (
          <button
            key={option.mode}
            type="button"
            onClick={() => setMode(option.mode)}
            title={`${option.label} theme`}
            aria-label={`${option.label} theme`}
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
