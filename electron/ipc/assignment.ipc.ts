import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { AssignmentRepositorySqlite } from '../adapters/sqlite/assignment.repository.sqlite';

export function registerAssignmentIpcHandlers(db: Database.Database): void {
  const repo = new AssignmentRepositorySqlite(db);

  ipcMain.handle(
    'assignment:list',
    async (_event, cohortId: string) => {
      return repo.listByCohort(cohortId);
    }
  );

  ipcMain.handle(
    'assignment:get',
    async (_event, { id }: { id: string }) => {
      return repo.get(id);
    }
  );

  ipcMain.handle(
    'assignment:create',
    async (_event, input: {
      id: string;
      cohortId: string;
      title: string;
      description?: string;
      releaseDate?: string;
      dueDate?: string;
    }) => {
      return repo.create({
        id: input.id,
        cohortId: input.cohortId,
        title: input.title,
        description: input.description,
        releaseDate: input.releaseDate,
        dueDate: input.dueDate,
      });
    }
  );

  ipcMain.handle(
    'assignment:update',
    async (_event, { id, ...updates }: { id: string; title?: string; description?: string; releaseDate?: string; dueDate?: string }) => {
      return repo.update(id, updates);
    }
  );

  ipcMain.handle(
    'assignment:delete',
    async (_event, { id }: { id: string }) => {
      return repo.delete(id);
    }
  );
}
