import type { Reminder } from './reminder.entity';

export interface ReminderRepository {
  getUpcomingAssignments(cohortId: string, daysAhead: number): Promise<Reminder[]>;
  getScheduleToday(cohortId: string): Promise<Reminder[]>;
}
