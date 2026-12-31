import { ipcMain } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { ScheduleRepositorySqlite } from '../adapters/sqlite/schedule.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import {
  createSchedule,
  dayOfWeekFromDate,
  type DayOfWeek,
  type Schedule,
} from '../../src/domain/schedules/schedule.entity';

interface CreateScheduleIpcInput {
  id: string;
  cohortId: string;
  startTime: string;
  endTime: string;
  eventDate?: string | null;
  title?: string | null;
  description?: string | null;
  remind?: boolean;
  dayOfWeek?: number;
}

interface UpdateScheduleIpcInput {
  id: string;
  dayOfWeek?: number;
  startTime?: string;
  endTime?: string;
  eventDate?: string | null;
  title?: string | null;
  description?: string | null;
  remind?: boolean;
}

export function registerScheduleIpcHandlers(db: Database.Database): void {
  const repo = new ScheduleRepositorySqlite(db);

  ipcMain.handle('schedule:list', async (_event, cohortId: string) => {
    return repo.listByCohort(cohortId);
  });

  ipcMain.handle('schedule:get', async (_event, { id }: { id: string }) => {
    return repo.get(id);
  });

  ipcMain.handle('schedule:create', async (_event, input: CreateScheduleIpcInput) => {
    const created = createSchedule(
      {
        id: input.id,
        cohortId: input.cohortId,
        startTime: input.startTime,
        endTime: input.endTime,
        eventDate: input.eventDate ?? null,
        title: input.title ?? null,
        description: input.description ?? null,
        remind: input.remind ?? false,
        dayOfWeek: input.dayOfWeek as DayOfWeek | undefined,
      },
      new Date().toISOString()
    );

    atomic((database) => {
      database
        .prepare(
          `INSERT INTO schedules
             (id, cohort_id, day_of_week, start_time, end_time, event_date, title, description, remind, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          created.id,
          created.cohortId,
          created.dayOfWeek,
          created.startTime,
          created.endTime,
          created.eventDate,
          created.title,
          created.description,
          created.remind ? 1 : 0,
          created.createdAt
        );
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'schedules',
        record_id: created.id,
        operation: 'insert',
        payload: JSON.stringify(created),
      });
    });

    return created;
  });

  ipcMain.handle('schedule:update', async (_event, { id, ...updates }: UpdateScheduleIpcInput) => {
    const existing = await repo.get(id);
    if (!existing) return null;

    let updated: Schedule | null = null;
    atomic((database) => {
      const sets: string[] = [];
      const values: unknown[] = [];

      if (updates.eventDate !== undefined) {
        sets.push('event_date = ?');
        values.push(updates.eventDate);
        sets.push('day_of_week = ?');
        values.push(
          updates.eventDate
            ? dayOfWeekFromDate(updates.eventDate)
            : updates.dayOfWeek ?? existing.dayOfWeek
        );
      } else if (updates.dayOfWeek !== undefined) {
        sets.push('day_of_week = ?');
        values.push(updates.dayOfWeek);
      }
      if (updates.startTime !== undefined) {
        sets.push('start_time = ?');
        values.push(updates.startTime);
      }
      if (updates.endTime !== undefined) {
        sets.push('end_time = ?');
        values.push(updates.endTime);
      }
      if (updates.title !== undefined) {
        sets.push('title = ?');
        values.push(updates.title);
      }
      if (updates.description !== undefined) {
        sets.push('description = ?');
        values.push(updates.description);
      }
      if (updates.remind !== undefined) {
        sets.push('remind = ?');
        values.push(updates.remind ? 1 : 0);
      }

      if (sets.length > 0) {
        values.push(id);
        database.prepare(`UPDATE schedules SET ${sets.join(', ')} WHERE id = ?`).run(...values);
      }

      const row = database.prepare('SELECT * FROM schedules WHERE id = ?').get(id) as {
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
      };
      updated = {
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
      addOutboxEntry(database, {
        id: `outbox-${randomUUID()}`,
        table_name: 'schedules',
        record_id: id,
        operation: 'update',
        payload: JSON.stringify(updated),
      });
    });

    return updated;
  });

  ipcMain.handle('schedule:delete', async (_event, { id }: { id: string }) => {
    let deleted = false;
    atomic((database) => {
      const result = database.prepare('DELETE FROM schedules WHERE id = ?').run(id);
      deleted = result.changes > 0;
      if (deleted) {
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'schedules',
          record_id: id,
          operation: 'delete',
          payload: JSON.stringify({ id }),
        });
      }
    });
    return deleted;
  });
}
