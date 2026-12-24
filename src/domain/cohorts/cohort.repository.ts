import type { Cohort, CreateCohortInput, UpdateCohortInput } from './cohort.entity';

export interface CohortRepository {
  list(): Promise<Cohort[]>;
  get(id: string): Promise<Cohort | null>;
  create(input: CreateCohortInput): Promise<Cohort>;
  update(id: string, input: UpdateCohortInput): Promise<Cohort | null>;
  delete(id: string): Promise<boolean>;
}
