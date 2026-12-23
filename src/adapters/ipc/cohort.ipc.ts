import type { CohortRepository } from '../../domain/cohorts/cohort.repository';
import type { Cohort, CreateCohortInput, UpdateCohortInput } from '../../domain/cohorts/cohort.entity';

const api = window.electronAPI;

export class CohortRepositoryIpc implements CohortRepository {
  async list(): Promise<Cohort[]> {
    const rows = await api.listCohorts();
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      type: r.type as 'Day' | 'Evening' | 'Weekend',
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async get(id: string): Promise<Cohort | null> {
    const row = await api.getCohort(id);
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      type: row.type as 'Day' | 'Evening' | 'Weekend',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async create(input: CreateCohortInput): Promise<Cohort> {
    await api.createCohort(input.id, input.name, input.type);
    return {
      id: input.id,
      name: input.name,
      type: input.type,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async update(id: string, input: UpdateCohortInput): Promise<Cohort | null> {
    await api.updateCohort(id, input.name, input.type);
    return this.get(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await api.deleteCohort(id);
    return (result as { changes: number }).changes > 0;
  }
}
