import { translate, type Language } from '../../i18n';

function localeFor(lang: Language): string {
  return lang === 'fr' ? 'fr-FR' : 'en-GB';
}

export function formatRelativeTime(
  iso: string | null | undefined,
  lang: Language = 'en'
): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const locale = localeFor(lang);

  if (diffSec < 60) return translate(lang, 'time.justNow');
  if (diffMin < 60) return translate(lang, 'time.minutesAgo', { count: diffMin });

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const timeStr = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return translate(lang, 'time.todayAt', { time: timeStr });

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return translate(lang, 'time.yesterdayAt', { time: timeStr });

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return translate(lang, 'time.daysAgo', { count: diffDays });

  return date.toLocaleDateString(locale, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function formatShortDate(dateStr: string | null | undefined, lang: Language = 'en'): string {
  if (!dateStr) return '—';
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(localeFor(lang), { month: 'short', day: 'numeric' });
}

export function formatMinutes(minutes: number): string {
  if (minutes < 1) return '< 1 min';
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

export function scheduleDurationHours(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return 0;
  return (eh * 60 + em - (sh * 60 + sm)) / 60;
}

export interface DurationBreakdown {
  minutes: number;
  hours: number;
  days: number;
}

/** Break a minute value into rounded minutes / hours / days for the duration popover. */
export function toDurationBreakdown(minutes: number): DurationBreakdown {
  const safe = Math.max(0, minutes);
  return {
    minutes: Math.round(safe),
    hours: Math.round((safe / 60) * 10) / 10,
    days: Math.round((safe / (60 * 24)) * 10) / 10,
  };
}
