import type { Assignment } from '../assignments/assignment.entity';
import type { Schedule } from '../schedules/schedule.entity';

export type ReminderType = 'assignment' | 'schedule';

export interface Reminder {
  id: string;
  type: ReminderType;
  title: string;
  dueDate: string | null;
  dayOfWeek?: number;
  startTime?: string;
  endTime?: string;
}

export interface UpcomingAssignmentReminder extends Reminder {
  type: 'assignment';
  daysUntil: number;
  isOverdue: boolean;
}

export interface ScheduleTodayReminder extends Reminder {
  type: 'schedule';
  startTime: string;
  endTime: string;
}

export function isReminderOverdue(dueDate: string | null): boolean {
  if (!dueDate) return false;
  return new Date(dueDate) < new Date();
}

export function reminderDaysUntil(dueDate: string | null): number {
  if (!dueDate) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dueDate);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}
