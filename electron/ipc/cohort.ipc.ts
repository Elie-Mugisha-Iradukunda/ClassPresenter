import { ipcMain } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { CohortRepositorySqlite } from '../adapters/sqlite/cohort.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import type { CohortType } from '../../src/domain/cohorts/cohort.entity';

export function registerCohortIpcHandlers(db: Database.Database): void {
  const repo = new CohortRepositorySqlite(db);

  ipcMain.handle('cohort:list', async () => {
    return repo.list();
  });

  ipcMain.handle('cohort:get', async (_event, id: string) => {
    return repo.get(id);
  });

  ipcMain.handle(
    'cohort:create',
    async (
      _event,
      input: {
        id: string;
        name: string;
        type: string;
        scheduleDate?: string;
        scheduleTime?: string;
        room?: string;
      }
    ) => {
      const existing = await repo.get(input.id);
      if (existing) {
        throw new Error(`A cohort with ID "${input.id}" already exists.`);
      }

      let created: Awaited<ReturnType<typeof repo.create>> | undefined;
      atomic((database) => {
        const now = new Date().toISOString();
        const room = input.room?.trim() || null;
        database
          .prepare(
            'INSERT INTO cohorts (id, name, type, schedule_date, schedule_time, room, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
          )
          .run(
            input.id,
            input.name,
            input.type as CohortType,
            input.scheduleDate ?? null,
            input.scheduleTime ?? null,
            room,
            now,
            now
          );
        created = {
          id: input.id,
          name: input.name,
          type: input.type as CohortType,
          scheduleDate: input.scheduleDate ?? undefined,
          scheduleTime: input.scheduleTime ?? undefined,
          room: room ?? undefined,
          createdAt: now,
          updatedAt: now,
        };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'cohorts',
          record_id: input.id,
          operation: 'insert',
          payload: JSON.stringify(created),
        });
      });

      return created!;
    }
  );

  ipcMain.handle(
    'cohort:update',
    async (
      _event,
      {
        id,
        ...updates
      }: {
        id: string;
        name?: string;
        type?: string;
        scheduleDate?: string;
        scheduleTime?: string;
        room?: string;
      }
    ) => {
      const existing = await repo.get(id);
      if (!existing) return null;

      let updated: Awaited<ReturnType<typeof repo.update>> = null;
      atomic((database) => {
        const now = new Date().toISOString();
        const sets: string[] = [];
        const values: unknown[] = [];

        if (updates.name !== undefined) {
          sets.push('name = ?');
          values.push(updates.name);
        }
        if (updates.type !== undefined) {
          sets.push('type = ?');
          values.push(updates.type);
        }
        if (updates.scheduleDate !== undefined) {
          sets.push('schedule_date = ?');
          values.push(updates.scheduleDate);
        }
        if (updates.scheduleTime !== undefined) {
          sets.push('schedule_time = ?');
          values.push(updates.scheduleTime);
        }
        if (updates.room !== undefined) {
          sets.push('room = ?');
          values.push(updates.room?.trim() || null);
        }
        sets.push('updated_at = ?');
        values.push(now, id);

        database.prepare(`UPDATE cohorts SET ${sets.join(', ')} WHERE id = ?`).run(...values);

        updated = {
          ...existing,
          ...(updates.name !== undefined && { name: updates.name }),
          ...(updates.type !== undefined && { type: updates.type as CohortType }),
          ...(updates.scheduleDate !== undefined && { scheduleDate: updates.scheduleDate }),
          ...(updates.scheduleTime !== undefined && { scheduleTime: updates.scheduleTime }),
          ...(updates.room !== undefined && { room: updates.room?.trim() || undefined }),
          updatedAt: now,
        };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'cohorts',
          record_id: id,
          operation: 'update',
          payload: JSON.stringify(updated),
        });
      });

      return updated;
    }
  );

  ipcMain.handle('cohort:delete', async (_event, id: string) => {
    let deleted = false;
    atomic((database) => {
      const result = database.prepare('DELETE FROM cohorts WHERE id = ?').run(id);
      deleted = result.changes > 0;
      if (deleted) {
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'cohorts',
          record_id: id,
          operation: 'delete',
          payload: JSON.stringify({ id }),
        });
      }
    });
    return deleted;
  });
}
