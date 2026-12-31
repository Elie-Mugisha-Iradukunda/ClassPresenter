import type { ReminderRepository } from '../../domain/reminders/reminder.repository';
import type { Reminder } from '../../domain/reminders/reminder.entity';

const api = window.electronAPI;

export class ReminderRepositoryIpc implements ReminderRepository {
  async getUpcomingAssignments(cohortId: string, _daysAhead: number): Promise<Reminder[]> {
    return api.getUpcomingAssignments(cohortId);
  }

  async getScheduleToday(cohortId: string): Promise<Reminder[]> {
    return api.getScheduleToday(cohortId);
  }
}
