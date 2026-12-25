import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { atomic } from '../atomic';
import { addOutboxEntry } from '../outbox';
import { TimingEventRepositorySqlite } from '../adapters/sqlite/timing-event.repository.sqlite';

export function registerTimingIpcHandlers(db: Database.Database): void {
  const repo = new TimingEventRepositorySqlite(db);

  ipcMain.handle(
    'timing:record',
    async (_event, input: {
      id: string;
      cohortId: string;
      deckId: string;
      slideNumber: number;
      eventType: string;
      durationMs: number;
    }) => {
      const outboxId = `outbox-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      atomic((database) => {
        // 1. State change: create timing event
        repo.create({
          id: input.id,
          cohortId: input.cohortId,
          deckId: input.deckId,
          slideNumber: input.slideNumber,
          eventType: input.eventType as 'slide_active' | 'pause' | 'resume' | 'idle',
          durationMs: input.durationMs,
        });

        // 2. Outbox entry (so Feature #9 cloud sync can upload this change)
        addOutboxEntry(database, {
          id: outboxId,
          table_name: 'timing_events',
          record_id: input.id,
          operation: 'insert',
          payload: JSON.stringify({
            cohortId: input.cohortId,
            deckId: input.deckId,
            slideNumber: input.slideNumber,
            eventType: input.eventType,
            durationMs: input.durationMs,
          }),
        });
      });
      return { success: true };
    }
  );

  ipcMain.handle(
    'timing:list',
    async (_event, { cohortId, deckId }: { cohortId: string; deckId: string }) => {
      return repo.listByCohortAndDeck(cohortId, deckId);
    }
  );

  ipcMain.handle(
    'timing:pace-estimate',
    async (_event, {
      cohortId,
      deckId,
      totalSlides,
      currentSlide,
    }: {
      cohortId: string;
      deckId: string;
      totalSlides: number;
      currentSlide: number;
    }) => {
      return repo.computePace(cohortId, deckId, totalSlides, currentSlide);
    }
  );
}
