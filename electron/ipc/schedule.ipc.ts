import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { ScheduleRepositorySqlite } from '../adapters/sqlite/schedule.repository.sqlite';
import type { DayOfWeek } from '../../src/domain/schedules/schedule.entity';

export function registerScheduleIpcHandlers(db: Database.Database): void {
  const repo = new ScheduleRepositorySqlite(db);

  ipcMain.handle(
    'schedule:list',
    async (_event, cohortId: string) => {
      return repo.listByCohort(cohortId);
    }
  );

  ipcMain.handle(
    'schedule:get',
    async (_event, { id }: { id: string }) => {
      return repo.get(id);
    }
  );

  ipcMain.handle(
    'schedule:create',
    async (_event, input: {
      id: string;
      cohortId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
    }) => {
      return repo.create({
        id: input.id,
        cohortId: input.cohortId,
        dayOfWeek: input.dayOfWeek as DayOfWeek,
        startTime: input.startTime,
        endTime: input.endTime,
      });
    }
  );

  ipcMain.handle(
    'schedule:update',
    async (_event, { id, ...updates }: { id: string; dayOfWeek?: number; startTime?: string; endTime?: string }) => {
      return repo.update(id, updates as { dayOfWeek?: DayOfWeek; startTime?: string; endTime?: string });
    }
  );

  ipcMain.handle(
    'schedule:delete',
    async (_event, { id }: { id: string }) => {
      return repo.delete(id);
    }
  );
}
