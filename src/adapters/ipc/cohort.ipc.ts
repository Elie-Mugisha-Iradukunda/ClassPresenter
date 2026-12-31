import type { CohortRepository } from '../../domain/cohorts/cohort.repository';
import type { Cohort, CreateCohortInput, UpdateCohortInput } from '../../domain/cohorts/cohort.entity';

const api = window.electronAPI;

export class CohortRepositoryIpc implements CohortRepository {
  async list(): Promise<Cohort[]> {
    return api.listCohorts();
  }

  async get(id: string): Promise<Cohort | null> {
    return api.getCohort(id);
  }

  async create(input: CreateCohortInput): Promise<Cohort> {
    return api.createCohort(
      input.id,
      input.name,
      input.type,
      input.scheduleDate,
      input.scheduleTime,
      input.room
    );
  }

  async update(id: string, input: UpdateCohortInput): Promise<Cohort | null> {
    return api.updateCohort(
      id,
      input.name,
      input.type,
      input.scheduleDate,
      input.scheduleTime,
      input.room
    );
  }

  async delete(id: string): Promise<boolean> {
    return api.deleteCohort(id);
  }
}
