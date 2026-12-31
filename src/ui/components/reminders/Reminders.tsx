import { useCallback, useEffect, useState } from 'react';
import type { Reminder } from '../../../domain/reminders/reminder.entity';
import { ReminderRepositoryIpc } from '../../../adapters/ipc/reminder.ipc';
import { formatShortDate } from '../../utils/format';
import { CalendarIcon, ClipboardIcon } from '../common/Icons';
import { useT } from '../../../i18n/LanguageProvider';

const reminderRepo = new ReminderRepositoryIpc();

const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface RemindersProps {
  cohortId: string;
}

/** Compact "Up next" list: today's classes and the nearest assignment deadlines. */
export function Reminders({ cohortId }: RemindersProps) {
  const { t, lang } = useT();
  const [upcoming, setUpcoming] = useState<Reminder[]>([]);
  const [today, setToday] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!cohortId) return;
    setLoading(true);
    try {
      const [assignments, schedules] = await Promise.all([
        reminderRepo.getUpcomingAssignments(cohortId, 7),
        reminderRepo.getScheduleToday(cohortId),
      ]);
      setUpcoming(assignments.slice(0, 3));
      setToday(schedules.slice(0, 3));
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  useEffect(() => {
    void load();
  }, [load]);

  const isOverdue = (dueDate: string | null): boolean =>
    !!dueDate && new Date(dueDate) < new Date();

  return (
    <section className="bg-surface rounded-xl border border-line p-5">
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-fg">{t('upNext.title')}</h2>
        <p className="text-xs text-muted mt-0.5">{t('upNext.subtitle')}</p>
      </div>

      {loading ? (
        <p className="py-6 text-center text-xs text-faint">{t('common.loading')}</p>
      ) : today.length === 0 && upcoming.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-strong bg-surface-2 py-6 text-center text-xs text-muted">
          {t('upNext.empty')}
        </p>
      ) : (
        <div className="space-y-4">
          {today.length > 0 && (
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <CalendarIcon className="w-3.5 h-3.5 text-info" />
                {t('home.todayClasses')}
              </h3>
              <ul className="space-y-1.5">
                {today.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate text-fg-soft">
                      {s.dayOfWeek !== undefined
                        ? t(`weekday.${s.dayOfWeek}` as 'weekday.0')
                        : t('schedule.classWord')}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted">
                      {s.startTime}–{s.endTime}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {upcoming.length > 0 && (
            <div>
              <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                <ClipboardIcon className="w-3.5 h-3.5 text-warning" />
                {t('upNext.dueSoon')}
              </h3>
              <ul className="space-y-1.5">
                {upcoming.map((a) => {
                  const overdue = isOverdue(a.dueDate);
                  return (
                    <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate text-fg-soft">{a.title}</span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] ${
                          overdue
                            ? 'bg-danger-soft text-danger'
                            : 'bg-warning-soft text-warning'
                        }`}
                      >
                        {overdue ? `${t('home.overdue')} · ` : ''}
                        {formatShortDate(a.dueDate, lang)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
