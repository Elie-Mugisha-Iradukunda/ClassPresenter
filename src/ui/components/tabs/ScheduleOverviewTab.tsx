import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Schedule } from '../../../domain/schedules/schedule.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { ScheduleRepositoryIpc } from '../../../adapters/ipc/schedule.ipc';
import { scheduleDurationHours } from '../../utils/format';
import { CalendarIcon } from '../common/Icons';
import { useT } from '../../../i18n/LanguageProvider';

const cohortRepo = new CohortRepositoryIpc();
const scheduleRepo = new ScheduleRepositoryIpc();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Slot {
  schedule: Schedule;
  cohort: Cohort;
}

interface ScheduleOverviewTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function ScheduleOverviewTab({ onOpenCohortTab }: ScheduleOverviewTabProps) {
  const { t, lang } = useT();
  const locale = lang === 'fr' ? 'fr-FR' : 'en-GB';
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const today = todayStr();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cohorts = await cohortRepo.list();
      const all: Slot[] = [];
      await Promise.all(
        cohorts.map(async (cohort) => {
          const items = await scheduleRepo.listByCohort(cohort.id);
          for (const schedule of items) all.push({ schedule, cohort });
        })
      );
      setSlots(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dated = useMemo(
    () =>
      slots
        .filter((s) => s.schedule.eventDate)
        .sort(
          (a, b) =>
            (a.schedule.eventDate ?? '').localeCompare(b.schedule.eventDate ?? '') ||
            a.schedule.startTime.localeCompare(b.schedule.startTime)
        ),
    [slots]
  );

  const recurring = useMemo(
    () =>
      slots
        .filter((s) => !s.schedule.eventDate)
        .sort((a, b) => a.schedule.dayOfWeek - b.schedule.dayOfWeek || a.schedule.startTime.localeCompare(b.schedule.startTime)),
    [slots]
  );

  const dateLabel = (dateStr: string | null): string => {
    if (!dateStr) return '';
    if (dateStr === today) return t('common.today');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tms = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    if (dateStr === tms) return t('time.tomorrow');
    return new Date(`${dateStr}T00:00:00`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  };

  const EventRow = ({ slot, showDate }: { slot: Slot; showDate: boolean }) => {
    const { schedule, cohort } = slot;
    const dur = scheduleDurationHours(schedule.startTime, schedule.endTime);
    return (
      <button
        type="button"
        onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
        className="flex w-full items-center gap-3 border-b border-line px-3 py-2.5 text-left transition last:border-b-0 hover:bg-surface-2"
      >
        {showDate ? (
          <span className="w-20 shrink-0 text-[11px] font-medium text-accent-600">{dateLabel(schedule.eventDate)}</span>
        ) : (
          <span className="w-20 shrink-0 text-[11px] font-medium text-muted">
            {t(`weekday.${schedule.dayOfWeek}` as 'weekday.0')}
          </span>
        )}
        <span className="w-24 shrink-0 font-mono text-xs text-fg-soft">
          {schedule.startTime}–{schedule.endTime}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
          {schedule.title || cohort.name}
        </span>
        <span className="shrink-0 text-[11px] text-muted">
          {dur > 0 ? `${dur.toFixed(1)}h` : '—'}
        </span>
      </button>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-canvas p-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold text-fg">
            <CalendarIcon className="w-5 h-5 text-info" />
            {t('timetable.title')}
          </h1>
          <p className="mt-0.5 text-sm text-muted">{t('timetable.subtitle')}</p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-line bg-surface py-12 text-center text-sm text-faint">
            {t('timetable.loading')}
          </div>
        ) : slots.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface py-12 text-center text-sm text-muted">
            {t('timetable.empty')}
          </div>
        ) : (
          <>
            {dated.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-line bg-surface">
                <header className="border-b border-line px-4 py-2.5 text-sm font-semibold text-fg">
                  {t('timetable.dated')}
                </header>
                {dated.map((slot) => (
                  <EventRow key={slot.schedule.id} slot={slot} showDate />
                ))}
              </section>
            )}

            {recurring.length > 0 && (
              <section className="overflow-hidden rounded-xl border border-line bg-surface">
                <header className="border-b border-line px-4 py-2.5 text-sm font-semibold text-fg">
                  {t('timetable.recurring')}
                </header>
                {recurring.map((slot) => (
                  <EventRow key={slot.schedule.id} slot={slot} showDate={false} />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
