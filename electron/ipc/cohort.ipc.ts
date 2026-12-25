import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { CohortRepositorySqlite } from '../adapters/sqlite/cohort.repository.sqlite';

export function registerCohortIpcHandlers(db: Database.Database): void {
  const repo = new CohortRepositorySqlite(db);

  ipcMain.handle('cohort:list', async () => {
    return repo.list();
  });

  ipcMain.handle('cohort:get', async (_event, id: string) => {
    return repo.get(id);
  });

  ipcMain.handle('cohort:create', async (_event, input: { id: string; name: string; type: string; scheduleDate?: string; scheduleTime?: string }) => {
    const existing = await repo.get(input.id);
    if (existing) return existing;
    return repo.create({
      id: input.id,
      name: input.name,
      type: input.type as 'Day' | 'Evening' | 'Weekend',
      scheduleDate: input.scheduleDate,
      scheduleTime: input.scheduleTime,
    });
  });

  ipcMain.handle('cohort:update', async (_event, { id, ...updates }: { id: string; name?: string; type?: string; scheduleDate?: string; scheduleTime?: string }) => {
    return repo.update(id, updates as { name?: string; type?: 'Day' | 'Evening' | 'Weekend'; scheduleDate?: string; scheduleTime?: string });
  });

  ipcMain.handle('cohort:delete', async (_event, id: string) => {
    return repo.delete(id);
  });
}
