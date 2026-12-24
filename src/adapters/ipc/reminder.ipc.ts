import type { ReminderRepository } from '../../domain/reminders/reminder.repository';
import type { Reminder, ReminderType } from '../../domain/reminders/reminder.entity';
import { isReminderOverdue, reminderDaysUntil } from '../../domain/reminders/reminder.entity';

const api = window.electronAPI;

export class ReminderRepositoryIpc implements ReminderRepository {
  async getUpcomingAssignments(cohortId: string, daysAhead: number): Promise<Reminder[]> {
    const rows = await api.getUpcomingAssignments(cohortId);
    return rows.map((r) => ({
      id: r.id,
      type: 'assignment' as ReminderType,
      title: r.title,
      dueDate: r.due_date,
      daysUntil: reminderDaysUntil(r.due_date),
      isOverdue: isReminderOverdue(r.due_date),
    }));
  }

  async getScheduleToday(cohortId: string): Promise<Reminder[]> {
    const rows = await api.getScheduleToday(cohortId);
    return rows.map((r) => ({
      id: r.id,
      type: 'schedule' as ReminderType,
      title: 'Class',
      dueDate: null,
      dayOfWeek: r.day_of_week,
      startTime: r.start_time,
      endTime: r.end_time,
    }));
  }
}
