import type {
  Schedule,
  CreateScheduleInput,
  UpdateScheduleInput,
} from './schedule.entity';

export interface ScheduleRepository {
  listByCohort(cohortId: string): Promise<Schedule[]>;
  get(id: string): Promise<Schedule | null>;
  create(input: CreateScheduleInput): Promise<Schedule>;
  update(id: string, input: UpdateScheduleInput): Promise<Schedule | null>;
  delete(id: string): Promise<boolean>;
  forDay(cohortId: string, dayOfWeek: number): Promise<Schedule[]>;
}
