import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { ProgressRepositorySqlite } from '../adapters/sqlite/progress.repository.sqlite';

export function registerProgressIpcHandlers(db: Database.Database): void {
  const repo = new ProgressRepositorySqlite(db);

  ipcMain.handle(
    'progress:record',
    async (_event, { cohortId, deckId, slideNumber }: { cohortId: string; deckId: string; slideNumber: number }) => {
      return repo.upsert({
        id: `${cohortId}-${deckId}`,
        cohortId,
        deckId,
        slideNumber,
      });
    }
  );

  ipcMain.handle(
    'progress:get',
    async (_event, { cohortId, deckId }: { cohortId: string; deckId: string }) => {
      return repo.get(cohortId, deckId);
    }
  );

  ipcMain.handle(
    'progress:list-by-cohort',
    async (_event, cohortId: string) => {
      return repo.listByCohort(cohortId);
    }
  );
}
