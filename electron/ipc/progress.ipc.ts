import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import { ProgressRepositorySqlite } from '../adapters/sqlite/progress.repository.sqlite';

export function registerProgressIpcHandlers(db: Database.Database): void {
  const repo = new ProgressRepositorySqlite(db);

  ipcMain.handle(
    'progress:record',
    async (_event, { cohortId, deckId, slideNumber }: { cohortId: string; deckId: string; slideNumber: number }) => {
      const outboxId = `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      atomic((database) => {
        // 1. State change: upsert progress
        repo.upsert({
          id: `${cohortId}-${deckId}`,
          cohortId,
          deckId,
          slideNumber,
        });

        // 2. Outbox entry (so Feature #9 cloud sync can upload this change)
        addOutboxEntry(database, {
          id: outboxId,
          table_name: 'progress',
          record_id: `${cohortId}-${deckId}`,
          operation: 'update',
          payload: JSON.stringify({ cohortId, deckId, slideNumber }),
        });
      });
      return { success: true };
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
