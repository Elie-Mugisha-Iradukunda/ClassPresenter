import { ipcMain } from 'electron';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { AssignmentRepositorySqlite } from '../adapters/sqlite/assignment.repository.sqlite';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import type { Assignment } from '../../src/domain/assignments/assignment.entity';

export function registerAssignmentIpcHandlers(db: Database.Database): void {
  const repo = new AssignmentRepositorySqlite(db);

  ipcMain.handle('assignment:list', async (_event, cohortId: string) => {
    return repo.listByCohort(cohortId);
  });

  ipcMain.handle('assignment:get', async (_event, { id }: { id: string }) => {
    return repo.get(id);
  });

  ipcMain.handle(
    'assignment:create',
    async (
      _event,
      input: {
        id: string;
        cohortId: string;
        title: string;
        description?: string;
        releaseDate?: string;
        dueDate?: string;
      }
    ) => {
      let created: Assignment | undefined;
      atomic((database) => {
        const now = new Date().toISOString();
        database
          .prepare(
            `INSERT INTO assignments (id, cohort_id, title, description, release_date, due_date, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            input.id,
            input.cohortId,
            input.title,
            input.description ?? null,
            input.releaseDate ?? null,
            input.dueDate ?? null,
            now,
            now
          );
        created = {
          id: input.id,
          cohortId: input.cohortId,
          title: input.title,
          description: input.description ?? null,
          releaseDate: input.releaseDate ?? null,
          dueDate: input.dueDate ?? null,
          createdAt: now,
          updatedAt: now,
        };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'assignments',
          record_id: input.id,
          operation: 'insert',
          payload: JSON.stringify(created),
        });
      });
      return created!;
    }
  );

  ipcMain.handle(
    'assignment:update',
    async (
      _event,
      {
        id,
        ...updates
      }: {
        id: string;
        title?: string;
        description?: string | null;
        releaseDate?: string | null;
        dueDate?: string | null;
      }
    ) => {
      const existing = await repo.get(id);
      if (!existing) return null;

      let updated: Assignment | null = null;
      atomic((database) => {
        const now = new Date().toISOString();
        const sets: string[] = [];
        const values: unknown[] = [];

        if (updates.title !== undefined) {
          sets.push('title = ?');
          values.push(updates.title);
        }
        if (updates.description !== undefined) {
          sets.push('description = ?');
          values.push(updates.description);
        }
        if (updates.releaseDate !== undefined) {
          sets.push('release_date = ?');
          values.push(updates.releaseDate);
        }
        if (updates.dueDate !== undefined) {
          sets.push('due_date = ?');
          values.push(updates.dueDate);
        }
        sets.push('updated_at = ?');
        values.push(now, id);

        database.prepare(`UPDATE assignments SET ${sets.join(', ')} WHERE id = ?`).run(...values);

        updated = {
          ...existing,
          ...(updates.title !== undefined && { title: updates.title }),
          ...(updates.description !== undefined && { description: updates.description }),
          ...(updates.releaseDate !== undefined && { releaseDate: updates.releaseDate }),
          ...(updates.dueDate !== undefined && { dueDate: updates.dueDate }),
          updatedAt: now,
        };
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'assignments',
          record_id: id,
          operation: 'update',
          payload: JSON.stringify(updated),
        });
      });

      return updated;
    }
  );

  ipcMain.handle('assignment:delete', async (_event, { id }: { id: string }) => {
    let deleted = false;
    atomic((database) => {
      const result = database.prepare('DELETE FROM assignments WHERE id = ?').run(id);
      deleted = result.changes > 0;
      if (deleted) {
        addOutboxEntry(database, {
          id: `outbox-${randomUUID()}`,
          table_name: 'assignments',
          record_id: id,
          operation: 'delete',
          payload: JSON.stringify({ id }),
        });
      }
    });
    return deleted;
  });
}
