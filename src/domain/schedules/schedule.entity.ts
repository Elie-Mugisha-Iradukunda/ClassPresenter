export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Schedule {
  id: string;
  cohortId: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  /** Specific calendar date (YYYY-MM-DD). null = a recurring weekly slot on dayOfWeek. */
  eventDate: string | null;
  title: string | null;
  description: string | null;
  /** Whether "today's classes" reminders include this entry. */
  remind: boolean;
  createdAt: string;
}

export interface CreateScheduleInput {
  id: string;
  cohortId: string;
  startTime: string;
  endTime: string;
  eventDate?: string | null;
  title?: string | null;
  description?: string | null;
  remind?: boolean;
  /** Optional; derived from eventDate when a date is given. */
  dayOfWeek?: DayOfWeek;
}

export interface UpdateScheduleInput {
  dayOfWeek?: DayOfWeek;
  startTime?: string;
  endTime?: string;
  eventDate?: string | null;
  title?: string | null;
  description?: string | null;
  remind?: boolean;
}

export function isValidDayOfWeek(value: number): value is DayOfWeek {
  return value >= 0 && value <= 6;
}

/** Derive the weekday (0=Sunday … 6=Saturday) from a YYYY-MM-DD date. */
export function dayOfWeekFromDate(dateStr: string): DayOfWeek {
  const date = new Date(`${dateStr}T00:00:00`);
  return (Number.isNaN(date.getTime()) ? 0 : date.getDay()) as DayOfWeek;
}

export function createSchedule(input: CreateScheduleInput, now: string): Schedule {
  const eventDate = input.eventDate ?? null;
  const dayOfWeek = eventDate ? dayOfWeekFromDate(eventDate) : input.dayOfWeek ?? 0;
  if (!isValidDayOfWeek(dayOfWeek)) {
    throw new Error(`Invalid day of week: ${dayOfWeek}`);
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    eventDate,
    title: input.title ?? null,
    description: input.description ?? null,
    remind: input.remind ?? false,
    createdAt: now,
  };
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getDayName(dayOfWeek: DayOfWeek): string {
  return DAY_NAMES[dayOfWeek];
}

export function scheduleDurationHours(startTime: string, endTime: string): number {
  const start = new Date(`2000-01-01T${startTime}`);
  const end = new Date(`2000-01-01T${endTime}`);
  return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
}
