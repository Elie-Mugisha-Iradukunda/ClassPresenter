import { useState, useEffect, useCallback } from 'react';
import type { Schedule } from '../../../domain/schedules/schedule.entity';
import { DayOfWeek } from '../../../domain/schedules/schedule.entity';
import { ScheduleRepositoryIpc } from '../../../adapters/ipc/schedule.ipc';
import { scheduleDurationHours } from '../../utils/format';
import { EditIcon, PlusIcon, TrashIcon } from '../common/Icons';
import { HelpTip } from '../common/HelpTip';

const scheduleRepo = new ScheduleRepositoryIpc();

const DAYS_OF_WEEK = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
];

interface ScheduleManagerProps {
  cohortId: string;
}

export function ScheduleManager({ cohortId }: ScheduleManagerProps) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    id: '',
    day_of_week: 1,
    start_time: '08:00',
    end_time: '10:00',
  });
  const [message, setMessage] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setMessage({ text, kind });
    setTimeout(() => {
      setMessage((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const loadSchedules = useCallback(async () => {
    try {
      const data = await scheduleRepo.listByCohort(cohortId);
      setSchedules(data);
    } catch (err) {
      notify('Error loading schedules: ' + (err as Error).message, 'err');
    }
  }, [cohortId, notify]);

  useEffect(() => {
    void loadSchedules();
  }, [loadSchedules]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.start_time || !formData.end_time) {
      notify('Please enter both start and end time.', 'err');
      return;
    }
    if (scheduleDurationHours(formData.start_time, formData.end_time) <= 0) {
      notify('End time must be after start time.', 'err');
      return;
    }

    try {
      if (editingId && editingId !== 'new') {
        await scheduleRepo.update(editingId, {
          dayOfWeek: formData.day_of_week as DayOfWeek,
          startTime: formData.start_time,
          endTime: formData.end_time,
        });
        notify('Schedule updated.');
      } else {
        await scheduleRepo.create({
          id: `sched-${Date.now()}`,
          cohortId,
          dayOfWeek: formData.day_of_week as DayOfWeek,
          startTime: formData.start_time,
          endTime: formData.end_time,
        });
        notify('Schedule entry added.');
      }

      setFormData({ id: '', day_of_week: 1, start_time: '08:00', end_time: '10:00' });
      setEditingId(null);
      await loadSchedules();
    } catch (err) {
      notify('Error saving schedule: ' + (err as Error).message, 'err');
    }
  };

  const handleEdit = (schedule: Schedule) => {
    setEditingId(schedule.id);
    setFormData({
      id: schedule.id,
      day_of_week: schedule.dayOfWeek,
      start_time: schedule.startTime,
      end_time: schedule.endTime,
    });
  };

  const handleDelete = async (id: string) => {
    try {
      await scheduleRepo.delete(id);
      setConfirmDeleteId(null);
      notify('Schedule entry deleted.');
      await loadSchedules();
    } catch (err) {
      notify('Error deleting schedule: ' + (err as Error).message, 'err');
    }
  };

  const getDayLabel = (dayOfWeek: DayOfWeek): string =>
    DAYS_OF_WEEK.find((d) => d.value === dayOfWeek)?.label ?? 'Unknown';

  return (
    <div className="bg-surface rounded-xl border border-line p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="flex items-center gap-1.5 text-base font-semibold text-fg">
            Teaching Schedule
            <HelpTip label="About the schedule">
              Slots repeat every week on the chosen day and time — this is a weekly template, not
              dated events. "Today's classes" reminders are built from the current day's slots.
            </HelpTip>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Weekly recurring class sessions for this cohort.
          </p>
        </div>
        {!editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId('new');
              setFormData({ id: '', day_of_week: 1, start_time: '08:00', end_time: '10:00' });
            }}
            className="inline-flex items-center gap-1 bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary-hover transition text-xs font-medium"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            Add Slot
          </button>
        )}
      </div>

      {editingId && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mb-4 p-4 bg-surface-2 border border-line rounded-lg space-y-3"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {editingId === 'new' ? 'New Schedule Slot' : 'Edit Schedule Slot'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">Day</label>
              <select
                className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.day_of_week}
                onChange={(e) =>
                  setFormData({ ...formData, day_of_week: parseInt(e.target.value, 10) })
                }
              >
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">Start</label>
              <input
                type="time"
                className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">End</label>
              <input
                type="time"
                className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.end_time}
                onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="bg-primary text-white px-3.5 py-1.5 rounded-md hover:bg-primary-hover transition text-xs font-medium"
            >
              {editingId === 'new' ? 'Add' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormData({ id: '', day_of_week: 1, start_time: '08:00', end_time: '10:00' });
              }}
              className="bg-line text-fg-soft px-3.5 py-1.5 rounded-md hover:bg-line-strong transition text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {schedules.length === 0 && !editingId ? (
        <p className="text-xs text-muted text-center py-6 bg-surface-2 rounded-lg border border-dashed border-line-strong">
          No schedule slots for this cohort yet.
        </p>
      ) : (
        <div className="divide-y divide-line">
          {schedules
            .slice()
            .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime))
            .map((s) => {
              const durationHours = scheduleDurationHours(s.startTime, s.endTime);
              const confirming = confirmDeleteId === s.id;
              return (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-fg">{getDayLabel(s.dayOfWeek)}</p>
                    <p className="text-xs text-muted font-mono">
                      {s.startTime} – {s.endTime}{' '}
                      <span className="font-sans text-faint">
                        ({durationHours > 0 ? `${durationHours.toFixed(1)}h` : 'invalid'})
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleDelete(s.id)}
                          className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium hover:bg-red-700"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded bg-surface-3 text-muted text-[11px] hover:bg-line"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEdit(s)}
                          className="p-1.5 rounded-md text-faint hover:text-fg hover:bg-surface-3 transition"
                          title="Edit schedule slot"
                        >
                          <EditIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(s.id)}
                          className="p-1.5 rounded-md text-faint hover:text-danger hover:bg-danger-soft transition"
                          title="Delete schedule slot"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {message && (
        <p
          className={`mt-3 text-xs px-3 py-1.5 rounded-md border ${
            message.kind === 'err'
              ? 'bg-danger-soft text-danger border-danger-border'
              : 'bg-sky-soft/60 text-sky border-accent-600/20'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
