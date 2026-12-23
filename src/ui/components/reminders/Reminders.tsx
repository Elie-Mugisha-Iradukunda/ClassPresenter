import { useState, useEffect, useCallback } from 'react';
import type { Reminder } from '../../../domain/reminders/reminder.entity';
import { ReminderRepositoryIpc } from '../../../adapters/ipc/reminder.ipc';

const reminderRepo = new ReminderRepositoryIpc();

interface RemindersProps {
  cohortId: string;
}

export function Reminders({ cohortId }: RemindersProps) {
  const [upcomingAssignments, setUpcomingAssignments] = useState<Reminder[]>([]);
  const [scheduleToday, setScheduleToday] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const loadReminders = useCallback(async () => {
    if (!cohortId) return;
    setLoading(true);
    try {
      const [assignments, schedules] = await Promise.all([
        reminderRepo.getUpcomingAssignments(cohortId, 7),
        reminderRepo.getScheduleToday(cohortId),
      ]);
      setUpcomingAssignments(assignments);
      setScheduleToday(schedules);
    } catch (err) {
      setMessage('Error loading reminders: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId, reminderRepo]);

  useEffect(() => {
    loadReminders();
  }, [cohortId, loadReminders]);

  const isOverdue = (dueDate: string | null): boolean => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  const daysUntil = (dueDate: string | null): number => {
    if (!dueDate) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dueDate);
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  };

  const totalItems = upcomingAssignments.length + scheduleToday.length;

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Reminders</h2>
          <p className="text-sm text-brand-600">
            Upcoming deadlines and today's classes
          </p>
        </div>
        {totalItems > 0 && (
          <span className="px-2 py-1 rounded-full bg-brand-500 text-white text-xs font-bold">
            {totalItems}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-brand-600 text-center py-8">Loading reminders...</p>
      ) : totalItems === 0 ? (
        <div className="text-center py-8">
          <p className="text-brand-600">No upcoming reminders.</p>
          <p className="text-xs text-brand-400 mt-2">
            Create assignments or schedule entries to see reminders here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {upcomingAssignments.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-brand-900 mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                Upcoming Assignments
              </h3>
              <table className="w-full border-collapse border border-brand-200">
                <thead>
                  <tr className="bg-brand-50 text-brand-600">
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Assignment</th>
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Due Date</th>
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {upcomingAssignments.map((a) => {
                    const overdue = isOverdue(a.dueDate);
                    const days = daysUntil(a.dueDate);
                    return (
                      <tr key={a.id} className={`hover:bg-brand-50 border-b border-brand-100 ${
                        overdue ? 'bg-red-50' : ''
                      }`}>
                        <td className="border border-brand-200 px-4 py-2 text-sm font-medium">
                          {a.title}
                        </td>
                        <td className="border border-brand-200 px-4 py-2 text-sm">
                          {a.dueDate ? (
                            <span className={`font-mono ${overdue ? 'text-red-600 font-bold' : 'text-brand-900'}`}>
                              {a.dueDate}
                            </span>
                          ) : (
                            <span className="text-brand-400">—</span>
                          )}
                        </td>
                        <td className="border border-brand-200 px-4 py-2 text-sm">
                          {overdue ? (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">Overdue</span>
                          ) : days === 0 ? (
                            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded">Due Today</span>
                          ) : days === 1 ? (
                            <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded">Due Tomorrow</span>
                          ) : (
                            <span className="text-xs bg-brand-100 text-brand-900 px-2 py-0.5 rounded">
                              Due in {days} days
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {scheduleToday.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-brand-900 mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-500"></span>
                Today's Classes
              </h3>
              <table className="w-full border-collapse border border-brand-200">
                <thead>
                  <tr className="bg-brand-50 text-brand-600">
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Day</th>
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Time</th>
                    <th className="border border-brand-200 px-4 py-2 text-left text-sm">Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleToday.map((s) => {
                    const start = new Date(`2000-01-01T${s.startTime}`);
                    const end = new Date(`2000-01-01T${s.endTime}`);
                    const durationMs = end.getTime() - start.getTime();
                    const durationHours = (durationMs / (1000 * 60 * 60)).toFixed(1);
                    return (
                      <tr key={s.id} className="hover:bg-brand-50 border-b border-brand-100">
                        <td className="border border-brand-200 px-4 py-2 text-sm font-medium">
                          {s.dayOfWeek !== undefined ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][s.dayOfWeek] : 'Unknown'}
                        </td>
                        <td className="border border-brand-200 px-4 py-2 text-sm font-mono text-brand-900">
                          {s.startTime} – {s.endTime}
                        </td>
                        <td className="border border-brand-200 px-4 py-2 text-sm text-brand-600">
                          {durationHours} hours
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {message && (
        <p className="mt-4 text-brand-600 text-sm">{message}</p>
      )}
    </div>
  );
}
