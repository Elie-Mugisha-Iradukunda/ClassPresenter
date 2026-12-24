import Database from 'better-sqlite3';
import type { ScheduleRepository } from '../../../src/domain/schedules/schedule.repository';
import type {
  DayOfWeek,
  Schedule,
  CreateScheduleInput,
  UpdateScheduleInput,
} from '../../../src/domain/schedules/schedule.entity';

export class ScheduleRepositorySqlite implements ScheduleRepository {
  constructor(private readonly db: Database.Database) {}

  listByCohort(cohortId: string): Promise<Schedule[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM schedules WHERE cohort_id = ? ORDER BY day_of_week ASC, start_time ASC'
      )
      .all(cohortId) as Array<{
        id: string;
        cohort_id: string;
        day_of_week: number;
        start_time: string;
        end_time: string;
        created_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  get(id: string): Promise<Schedule | null> {
    const row = this.db
      .prepare('SELECT * FROM schedules WHERE id = ?')
      .get(id) as
      | {
          id: string;
          cohort_id: string;
          day_of_week: number;
          start_time: string;
          end_time: string;
          created_at: string;
        }
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  create(input: CreateScheduleInput): Promise<Schedule> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO schedules (id, cohort_id, day_of_week, start_time, end_time, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        input.id,
        input.cohortId,
        input.dayOfWeek,
        input.startTime,
        input.endTime,
        now
      );
    return Promise.resolve({
      id: input.id,
      cohortId: input.cohortId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      createdAt: now,
    });
  }

  update(id: string, input: UpdateScheduleInput): Promise<Schedule | null> {
    return this.get(id).then((existing) => {
      if (!existing) return null;

      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.dayOfWeek !== undefined) {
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
      values.push(id);

      this.db
        .prepare(`UPDATE schedules SET ${updates.join(', ')} WHERE id = ?`)
        .run(...values);

      return Promise.resolve({
        ...existing,
        ...(input.dayOfWeek !== undefined && { dayOfWeek: input.dayOfWeek }),
        ...(input.startTime !== undefined && { startTime: input.startTime }),
        ...(input.endTime !== undefined && { endTime: input.endTime }),
      });
    });
  }

  delete(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM schedules WHERE id = ?').run(id);
    return Promise.resolve(result.changes > 0);
  }

  forDay(cohortId: string, dayOfWeek: number): Promise<Schedule[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM schedules WHERE cohort_id = ? AND day_of_week = ? ORDER BY start_time ASC'
      )
      .all(cohortId, dayOfWeek) as Array<{
        id: string;
        cohort_id: string;
        day_of_week: number;
        start_time: string;
        end_time: string;
        created_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  private mapRow(row: {
    id: string;
    cohort_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    created_at: string;
  }): Schedule {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      dayOfWeek: row.day_of_week as DayOfWeek,
      startTime: row.start_time,
      endTime: row.end_time,
      createdAt: row.created_at,
    };
  }
}
