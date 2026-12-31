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
    return api.listSchedules(cohortId);
  }

  async get(id: string): Promise<Schedule | null> {
    return api.getSchedule(id);
  }

  async create(input: CreateScheduleInput): Promise<Schedule> {
    return api.createSchedule({
      id: input.id,
      cohortId: input.cohortId,
      startTime: input.startTime,
      endTime: input.endTime,
      eventDate: input.eventDate ?? null,
      title: input.title ?? null,
      description: input.description ?? null,
      remind: input.remind ?? false,
      dayOfWeek: input.dayOfWeek,
    });
  }

  async update(id: string, input: UpdateScheduleInput): Promise<Schedule | null> {
    return api.updateSchedule(id, {
      ...(input.dayOfWeek !== undefined && { dayOfWeek: input.dayOfWeek }),
      ...(input.startTime !== undefined && { startTime: input.startTime }),
      ...(input.endTime !== undefined && { endTime: input.endTime }),
      ...(input.eventDate !== undefined && { eventDate: input.eventDate }),
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.remind !== undefined && { remind: input.remind }),
    });
  }

  async delete(id: string): Promise<boolean> {
    return api.deleteSchedule(id);
  }

  async forDay(cohortId: string, dayOfWeek: number): Promise<Schedule[]> {
    const all = await this.listByCohort(cohortId);
    return all.filter((s) => s.dayOfWeek === dayOfWeek);
  }

  getDayName(dayOfWeek: DayOfWeek): string {
    return getDayName(dayOfWeek);
  }
}
