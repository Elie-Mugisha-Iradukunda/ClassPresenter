import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Schedule } from '../../../domain/schedules/schedule.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { ScheduleRepositoryIpc } from '../../../adapters/ipc/schedule.ipc';
import { scheduleDurationHours } from '../../utils/format';
import { CalendarIcon } from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();
const scheduleRepo = new ScheduleRepositoryIpc();

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface Slot {
  schedule: Schedule;
  cohort: Cohort;
}

interface ScheduleOverviewTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
}

export function ScheduleOverviewTab({ onOpenCohortTab }: ScheduleOverviewTabProps) {
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const today = new Date().getDay();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const cohorts = await cohortRepo.list();
      const all: Slot[] = [];
      await Promise.all(
        cohorts.map(async (cohort) => {
          const items = await scheduleRepo.listByCohort(cohort.id);
          for (const schedule of items) {
            all.push({ schedule, cohort });
          }
        })
      );
      all.sort((a, b) => a.schedule.startTime.localeCompare(b.schedule.startTime));
      setSlots(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#f3f6fa] p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-[#2563eb]" />
            Weekly Timetable
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            All scheduled classes across cohorts. Click a class to open its cohort tab.
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-[#d8e0ea] py-12 text-center text-sm text-slate-400">
            Loading timetable…
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DAY_ORDER.map((day) => {
              const daySlots = slots.filter((s) => s.schedule.dayOfWeek === day);
              const isToday = day === today;
              return (
                <section
                  key={day}
                  className={`bg-white rounded-xl border p-4 ${
                    isToday ? 'border-accent-600 ring-1 ring-accent-600/20' : 'border-[#d8e0ea]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-900">{DAY_LABELS[day]}</h2>
                    {isToday && (
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-100 text-accent-700">
                        Today
                      </span>
                    )}
                  </div>
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400 py-3">No classes</p>
                  ) : (
                    <div className="space-y-2">
                      {daySlots.map(({ schedule, cohort }) => {
                        const dur = scheduleDurationHours(schedule.startTime, schedule.endTime);
                        return (
                          <button
                            key={schedule.id}
                            type="button"
                            onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                            className="w-full text-left p-2.5 rounded-lg bg-[#f8fafc] border border-slate-200 hover:border-accent-600/60 hover:bg-sky-50/40 transition"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-mono font-semibold text-slate-800">
                                {schedule.startTime} – {schedule.endTime}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {dur > 0 ? `${dur.toFixed(1)}h` : '—'}
                              </span>
                            </div>
                            <p className="text-sm font-medium text-slate-900 mt-1 truncate">{cohort.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {cohort.type}
                              {cohort.room ? ` · Room ${cohort.room}` : ''}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
