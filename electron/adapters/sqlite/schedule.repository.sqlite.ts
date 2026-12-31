import Database from 'better-sqlite3';
import type { ScheduleRepository } from '../../../src/domain/schedules/schedule.repository';
import type {
  DayOfWeek,
  Schedule,
  CreateScheduleInput,
  UpdateScheduleInput,
} from '../../../src/domain/schedules/schedule.entity';
import { dayOfWeekFromDate } from '../../../src/domain/schedules/schedule.entity';

interface ScheduleRow {
  id: string;
  cohort_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  event_date: string | null;
  title: string | null;
  description: string | null;
  remind: number;
  created_at: string;
}

export class ScheduleRepositorySqlite implements ScheduleRepository {
  constructor(private readonly db: Database.Database) {}

  listByCohort(cohortId: string): Promise<Schedule[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM schedules WHERE cohort_id = ?
         ORDER BY (event_date IS NULL), event_date ASC, start_time ASC`
      )
      .all(cohortId) as ScheduleRow[];
    return Promise.resolve(rows.map(this.mapRow));
  }

  get(id: string): Promise<Schedule | null> {
    const row = this.db.prepare('SELECT * FROM schedules WHERE id = ?').get(id) as
      | ScheduleRow
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  create(input: CreateScheduleInput): Promise<Schedule> {
    const now = new Date().toISOString();
    const eventDate = input.eventDate ?? null;
    const dayOfWeek = eventDate ? dayOfWeekFromDate(eventDate) : input.dayOfWeek ?? 0;
    const title = input.title ?? null;
    const description = input.description ?? null;
    const remind = input.remind ? 1 : 0;

    this.db
      .prepare(
        `INSERT INTO schedules
           (id, cohort_id, day_of_week, start_time, end_time, event_date, title, description, remind, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        input.cohortId,
        dayOfWeek,
        input.startTime,
        input.endTime,
        eventDate,
        title,
        description,
        remind,
        now
      );

    return Promise.resolve({
      id: input.id,
      cohortId: input.cohortId,
      dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      eventDate,
      title,
      description,
      remind: remind === 1,
      createdAt: now,
    });
  }

  update(id: string, input: UpdateScheduleInput): Promise<Schedule | null> {
    return this.get(id).then((existing) => {
      if (!existing) return null;

      const updates: string[] = [];
      const values: unknown[] = [];

      // A date change re-derives the weekday.
      if (input.eventDate !== undefined) {
        updates.push('event_date = ?');
        values.push(input.eventDate);
        updates.push('day_of_week = ?');
        values.push(input.eventDate ? dayOfWeekFromDate(input.eventDate) : input.dayOfWeek ?? existing.dayOfWeek);
      } else if (input.dayOfWeek !== undefined) {
        updates.push('day_of_week = ?');
        values.push(input.dayOfWeek);
      }
      if (input.startTime !== undefined) {
        updates.push('start_time = ?');
        values.push(input.startTime);
      }
      if (input.endTime !== undefined) {
        updates.push('end_time = ?');
        values.push(input.endTime);
      }
      if (input.title !== undefined) {
        updates.push('title = ?');
        values.push(input.title);
      }
      if (input.description !== undefined) {
        updates.push('description = ?');
        values.push(input.description);
      }
      if (input.remind !== undefined) {
        updates.push('remind = ?');
        values.push(input.remind ? 1 : 0);
      }

      if (updates.length > 0) {
        values.push(id);
        this.db.prepare(`UPDATE schedules SET ${updates.join(', ')} WHERE id = ?`).run(...values);
      }

      return this.get(id);
    });
  }

  delete(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
    return Promise.resolve(result.changes > 0);
  }

  forDay(cohortId: string, dayOfWeek: number): Promise<Schedule[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM schedules
         WHERE cohort_id = ? AND event_date IS NULL AND day_of_week = ?
         ORDER BY start_time ASC`
      )
      .all(cohortId, dayOfWeek) as ScheduleRow[];
    return Promise.resolve(rows.map(this.mapRow));
  }

  private mapRow(row: ScheduleRow): Schedule {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      dayOfWeek: row.day_of_week as DayOfWeek,
      startTime: row.start_time,
      endTime: row.end_time,
      eventDate: row.event_date,
      title: row.title,
      description: row.description,
      remind: row.remind === 1,
      createdAt: row.created_at,
    };
  }
}
