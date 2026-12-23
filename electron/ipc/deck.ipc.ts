import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { DeckRepositorySqlite } from '../adapters/sqlite/deck.repository.sqlite';

export function registerDeckIpcHandlers(db: Database.Database): void {
  const repo = new DeckRepositorySqlite(db);

  ipcMain.handle(
    'deck:get-or-create',
    async (_event, { id, name, totalSlides, cohortId }: { id: string; name: string; totalSlides: number; cohortId: string }) => {
      return repo.getOrCreate(id, name, totalSlides, cohortId);
    }
  );

  ipcMain.handle(
    'deck:get',
    async (_event, id: string) => {
      return repo.get(id);
    }
  );

  ipcMain.handle(
    'deck:update-total-slides',
    async (_event, { id, totalSlides }: { id: string; totalSlides: number }) => {
      return repo.update(id, { totalSlides });
    }
  );

  ipcMain.handle(
    'deck:list-by-cohort',
    async (_event, cohortId: string) => {
      return repo.listByCohort(cohortId);
    }
  );
}
