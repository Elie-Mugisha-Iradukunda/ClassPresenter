import { ipcMain } from 'electron';
import Database from 'better-sqlite3';
import { ReminderRepositorySqlite } from '../adapters/sqlite/reminder.repository.sqlite';
import { AssignmentRepositorySqlite } from '../adapters/sqlite/assignment.repository.sqlite';
import { ScheduleRepositorySqlite } from '../adapters/sqlite/schedule.repository.sqlite';

export function registerReminderIpcHandlers(db: Database.Database): void {
  const assignmentRepo = new AssignmentRepositorySqlite(db);
  const scheduleRepo = new ScheduleRepositorySqlite(db);
  const reminderRepo = new ReminderRepositorySqlite(db, assignmentRepo, scheduleRepo);

  ipcMain.handle(
    'reminder:upcoming-assignments',
    async (_event, cohortId: string) => {
      return reminderRepo.getUpcomingAssignments(cohortId, 7);
    }
  );

  ipcMain.handle(
    'reminder:schedule-today',
    async (_event, cohortId: string) => {
      return reminderRepo.getScheduleToday(cohortId);
    }
  );
}
