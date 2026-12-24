export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Schedule {
  id: string;
  cohortId: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:MM
  endTime: string;   // HH:MM
  createdAt: string;
}

export interface CreateScheduleInput {
  id: string;
  cohortId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface UpdateScheduleInput {
  dayOfWeek?: DayOfWeek;
  startTime?: string;
  endTime?: string;
}

export function isValidDayOfWeek(value: number): value is DayOfWeek {
  return value >= 0 && value <= 6;
}

export function createSchedule(input: CreateScheduleInput, now: string): Schedule {
  if (!isValidDayOfWeek(input.dayOfWeek)) {
    throw new Error(`Invalid day of week: ${input.dayOfWeek}`);
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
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
