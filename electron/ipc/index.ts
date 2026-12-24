import Database from 'better-sqlite3';
import { registerCohortIpcHandlers } from './cohort.ipc';
import { registerProgressIpcHandlers } from './progress.ipc';
import { registerAssignmentIpcHandlers } from './assignment.ipc';
import { registerScheduleIpcHandlers } from './schedule.ipc';
import { registerReminderIpcHandlers } from './reminder.ipc';
import { registerTimingIpcHandlers } from './timing.ipc';
import { registerDeckIpcHandlers } from './deck.ipc';

export function registerAllIpcHandlers(db: Database.Database): void {
  registerCohortIpcHandlers(db);
  registerProgressIpcHandlers(db);
  registerAssignmentIpcHandlers(db);
  registerScheduleIpcHandlers(db);
  registerReminderIpcHandlers(db);
  registerTimingIpcHandlers(db);
  registerDeckIpcHandlers(db);
}
