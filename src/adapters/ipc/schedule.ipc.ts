import type { ScheduleRepository } from '../../domain/schedules/schedule.repository';
import type {
  Schedule,
  CreateScheduleInput,
  UpdateScheduleInput,
} from '../../domain/schedules/schedule.entity';
import { DayOfWeek, getDayName } from '../../domain/schedules/schedule.entity';

const api = window.electronAPI;

export class ScheduleRepositoryIpc implements ScheduleRepository {
  async listByCohort(cohortId: string): Promise<Schedule[]> {
    const rows = await api.listSchedules(cohortId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohort_id,
      dayOfWeek: r.day_of_week as DayOfWeek,
      startTime: r.start_time,
      endTime: r.end_time,
      createdAt: r.created_at,
    }));
  }

  async get(id: string): Promise<Schedule | null> {
    const row = await api.getSchedule(id);
    if (!row) return null;
    return {
      id: row.id,
      cohortId: row.cohort_id,
      dayOfWeek: row.day_of_week as DayOfWeek,
      startTime: row.start_time,
      endTime: row.end_time,
      createdAt: row.created_at,
    };
  }

  async create(input: CreateScheduleInput): Promise<Schedule> {
    await api.createSchedule({
      id: input.id,
      cohort_id: input.cohortId,
      day_of_week: input.dayOfWeek,
      start_time: input.startTime,
      end_time: input.endTime,
    });
    return {
      id: input.id,
      cohortId: input.cohortId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      endTime: input.endTime,
      createdAt: new Date().toISOString(),
    };
  }

  async update(id: string, input: UpdateScheduleInput): Promise<Schedule | null> {
    const updates: Record<string, unknown> = {};
    if (input.dayOfWeek !== undefined) updates.dayOfWeek = input.dayOfWeek;
    if (input.startTime !== undefined) updates.startTime = input.startTime;
    if (input.endTime !== undefined) updates.endTime = input.endTime;

    const result = await api.updateSchedule(id, updates);
    if ((result as { changes: number }).changes === 0) return null;
    return this.get(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await api.deleteSchedule(id);
    return (result as { changes: number }).changes > 0;
  }

  async forDay(cohortId: string, dayOfWeek: number): Promise<Schedule[]> {
    const all = await this.listByCohort(cohortId);
    return all.filter((s) => s.dayOfWeek === dayOfWeek);
  }

  getDayName(dayOfWeek: DayOfWeek): string {
    return getDayName(dayOfWeek);
  }
}
