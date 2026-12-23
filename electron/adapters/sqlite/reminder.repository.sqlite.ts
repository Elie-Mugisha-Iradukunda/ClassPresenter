import Database from 'better-sqlite3';
import type { ReminderRepository } from '../../../src/domain/reminders/reminder.repository';
import type { Reminder, ReminderType } from '../../../src/domain/reminders/reminder.entity';
import { isReminderOverdue, reminderDaysUntil } from '../../../src/domain/reminders/reminder.entity';
import type { Assignment } from '../../../src/domain/assignments/assignment.entity';
import type { Schedule } from '../../../src/domain/schedules/schedule.entity';

export class ReminderRepositorySqlite implements ReminderRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly assignmentRepo: { listByCohort: (cohortId: string) => Promise<Assignment[]> },
    private readonly scheduleRepo: { forDay: (cohortId: string, dayOfWeek: number) => Promise<Schedule[]> }
  ) {}

  getUpcomingAssignments(cohortId: string, daysAhead: number): Promise<Reminder[]> {
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + daysAhead);
    const dateStr = sevenDaysFromNow.toISOString().split('T')[0];

    const rows = this.db
      .prepare(
        `SELECT * FROM assignments
         WHERE cohort_id = ? AND due_date IS NOT NULL AND due_date <= ?
         ORDER BY due_date ASC`
      )
      .all(cohortId, dateStr) as Array<{
        id: string;
        cohort_id: string;
        title: string;
        description: string | null;
        release_date: string | null;
        due_date: string | null;
        created_at: string;
        updated_at: string;
      }>;

    return Promise.resolve(
      rows.map((row) => ({
        id: row.id,
        type: 'assignment' as ReminderType,
        title: row.title,
        dueDate: row.due_date,
        daysUntil: reminderDaysUntil(row.due_date),
        isOverdue: isReminderOverdue(row.due_date),
      }))
    );
  }

  getScheduleToday(cohortId: string): Promise<Reminder[]> {
    const today = new Date().getDay(); // 0 = Sunday, 1 = Monday, etc.

    return this.scheduleRepo.forDay(cohortId, today).then((schedules) =>
      Promise.resolve(
        schedules.map((s) => ({
          id: s.id,
          type: 'schedule' as ReminderType,
          title: `${s.dayOfWeek === today ? 'Today' : ''} Class`.trim() || 'Class',
          dueDate: null,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
        }))
      )
    );
  }
}
