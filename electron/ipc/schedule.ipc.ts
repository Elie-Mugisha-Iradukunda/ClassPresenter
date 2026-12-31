import { ipcMain } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { ScheduleRepositorySqlite } from '../adapters/sqlite/schedule.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import type { DayOfWeek, Schedule } from '../../src/domain/schedules/schedule.entity';

export function registerScheduleIpcHandlers(db: Database.Database): void {
  const repo = new ScheduleRepositorySqlite(db);

  ipcMain.handle('schedule:list', async (_event, cohortId: string) => {
    return repo.listByCohort(cohortId);
  });

  ipcMain.handle('schedule:get', async (_event, { id }: { id: string }) => {
    return repo.get(id);
  });

  ipcMain.handle(
    'schedule:create',
    async (
      _event,
      input: {
        id: string;
        cohortId: string;
        dayOfWeek: number;
        startTime: string;
        endTime: string;
      }
    ) => {
      let created: Schedule | undefined;
      atomic((database) => {
        const now = new Date().toISOString();
        database
          .prepare(
            'INSERT INTO schedules (id, cohort_id, day_of_week, start_time, end_time, created_at) VALUES (?, ?, ?, ?, ?, ?)'
          )
          .run(input.id, input.cohortId, input.dayOfWeek, input.startTime, input.endTime, now);
        created = {
          id: input.id,
          cohortId: input.cohortId,
          dayOfWeek: input.dayOfWeek as DayOfWeek,
          startTime: input.startTime,
          endTime: input.endTime,
          createdAt: now,
        };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'schedules',
          record_id: input.id,
          operation: 'insert',
          payload: JSON.stringify(created),
        });
      });
      return created!;
    }
  );

  ipcMain.handle(
    'schedule:update',
    async (
      _event,
      {
        id,
        ...updates
      }: {
        id: string;
        dayOfWeek?: number;
        startTime?: string;
        endTime?: string;
      }
    ) => {
      const existing = await repo.get(id);
      if (!existing) return null;

      let updated: Schedule | null = null;
      atomic((database) => {
        const sets: string[] = [];
        const values: unknown[] = [];

        if (updates.dayOfWeek !== undefined) {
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
        if (sets.length > 0) {
          values.push(id);
          database.prepare(`UPDATE schedules SET ${sets.join(', ')} WHERE id = ?`).run(...values);
        }

        updated = {
          ...existing,
          ...(updates.dayOfWeek !== undefined && { dayOfWeek: updates.dayOfWeek as DayOfWeek }),
          ...(updates.startTime !== undefined && { startTime: updates.startTime }),
          ...(updates.endTime !== undefined && { endTime: updates.endTime }),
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
    }
  );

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
