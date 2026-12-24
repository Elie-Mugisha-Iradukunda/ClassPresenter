import { useState, useEffect, useCallback } from 'react';
import type { Schedule } from '../../../domain/schedules/schedule.entity';
import { ScheduleRepositoryIpc } from '../../../adapters/ipc/schedule.ipc';
import { DayOfWeek } from '../../../domain/schedules/schedule.entity';

const scheduleRepo = new ScheduleRepositoryIpc();

const DAYS_OF_WEEK = [
  { value: 0, label: 'Sunday' },
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
];

interface ScheduleManagerProps {
  cohortId: string;
}

export function ScheduleManager({ cohortId }: ScheduleManagerProps) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    id: '',
    day_of_week: 1,
    start_time: '08:00',
    end_time: '10:00',
  });
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadSchedules();
  }, [cohortId, scheduleRepo]);

  const loadSchedules = useCallback(async () => {
    try {
      const data = await scheduleRepo.listByCohort(cohortId);
      setSchedules(data);
    } catch (err) {
      setMessage('Error loading schedules: ' + (err as Error).message);
    }
  }, [cohortId, scheduleRepo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.start_time || !formData.end_time) {
      setMessage('Please enter both start and end time.');
      return;
    }

    try {
      if (editingId) {
        await scheduleRepo.update(editingId, {
          dayOfWeek: formData.day_of_week as DayOfWeek,
          startTime: formData.start_time,
          endTime: formData.end_time,
        });
        setMessage('Schedule updated.');
      } else {
        const newId = `sched-${Date.now()}`;
        await scheduleRepo.create({
          id: newId,
          cohortId,
          dayOfWeek: formData.day_of_week as DayOfWeek,
          startTime: formData.start_time,
          endTime: formData.end_time,
        });
        setMessage('Schedule created.');
      }

      setFormData({
        id: '',
        day_of_week: 1,
        start_time: '08:00',
        end_time: '10:00',
      });
      setEditingId(null);
      await loadSchedules();
    } catch (err) {
      setMessage('Error saving schedule: ' + (err as Error).message);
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

  const handleCancel = () => {
    setEditingId(null);
    setFormData({
      id: '',
      day_of_week: 1,
      start_time: '08:00',
      end_time: '10:00',
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this schedule entry?')) return;
    try {
      await scheduleRepo.delete(id);
      setMessage('Schedule deleted.');
      await loadSchedules();
    } catch (err) {
      setMessage('Error deleting schedule: ' + (err as Error).message);
    }
  };

  const getDayLabel = (dayOfWeek: DayOfWeek): string => {
    const day = DAYS_OF_WEEK.find((d) => d.value === dayOfWeek);
    return day ? day.label : 'Unknown';
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Teaching Schedule</h2>
          <p className="text-sm text-brand-600">
            Weekly teaching schedule for this cohort
          </p>
        </div>
        {!editingId && (
          <button
            onClick={() => {
              setEditingId('new');
              setFormData({
                id: '',
                day_of_week: 1,
                start_time: '08:00',
                end_time: '10:00',
              });
            }}
            className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm"
          >
            + Add Schedule Entry
          </button>
        )}
      </div>

      {editingId && (
        <div className="mb-6 p-4 bg-brand-50 border border-brand-200 rounded-lg">
          <h3 className="text-sm font-semibold text-brand-900 mb-3">
            {editingId === 'new' ? 'New Schedule Entry' : 'Edit Schedule Entry'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-brand-700 mb-1">
                  Day of Week
                </label>
                <select
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={formData.day_of_week}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      day_of_week: parseInt(e.target.value),
                    })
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
                <label className="block text-xs font-medium text-brand-700 mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={formData.start_time}
                  onChange={(e) =>
                    setFormData({ ...formData, start_time: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-700 mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={formData.end_time}
                  onChange={(e) =>
                    setFormData({ ...formData, end_time: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm"
              >
                {editingId === 'new' ? 'Create' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="bg-brand-400 text-white px-4 py-2 rounded hover:bg-brand-500 transition text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {schedules.length === 0 && !editingId ? (
        <p className="text-brand-600 text-center py-8">
          No schedule entries for this cohort yet. Click "+ Add Schedule Entry" to create one.
        </p>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Day</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Start Time</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">End Time</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Duration</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Actions</th>
            </tr>
          </thead>
          <tbody>
            {schedules
              .slice()
              .sort(
                (a, b) =>
                  a.dayOfWeek - b.dayOfWeek ||
                  a.startTime.localeCompare(b.startTime)
              )
              .map((s) => {
                const start = new Date(`2000-01-01T${s.startTime}`);
                const end = new Date(`2000-01-01T${s.endTime}`);
                const durationMs = end.getTime() - start.getTime();
                const durationHours = (durationMs / (1000 * 60 * 60)).toFixed(1);

                return (
                  <tr key={s.id} className="hover:bg-brand-50">
                    <td className="border border-brand-200 px-4 py-2 text-sm font-medium">
                      {getDayLabel(s.dayOfWeek)}
                    </td>
                    <td className="border border-brand-200 px-4 py-2 text-sm">
                      {s.startTime}
                    </td>
                    <td className="border border-brand-200 px-4 py-2 text-sm">
                      {s.endTime}
                    </td>
                    <td className="border border-brand-200 px-4 py-2 text-sm text-brand-600">
                      {durationHours} hours
                    </td>
                    <td className="border border-brand-200 px-4 py-2 text-sm">
                      <button
                        onClick={() => handleEdit(s)}
                        className="text-brand-600 hover:text-brand-800 underline underline-offset-4"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        className="ml-3 text-red-600 hover:text-red-800 underline underline-offset-4"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      )}

      {message && (
        <p className="mt-4 text-brand-600 text-sm">{message}</p>
      )}
    </div>
  );
}
