import type { ProgressRepository } from '../../domain/progress/progress.repository';
import type { Progress, CreateProgressInput } from '../../domain/progress/progress.entity';

const api = window.electronAPI;

export class ProgressRepositoryIpc implements ProgressRepository {
  async listByCohort(cohortId: string): Promise<Progress[]> {
    const rows = await api.listProgressForCohort(cohortId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohort_id,
      deckId: r.deck_id,
      slideNumber: r.slide_number,
      updatedAt: r.updated_at,
    }));
  }

  async get(cohortId: string, deckId: string): Promise<Progress | null> {
    const row = await api.getProgress(cohortId, deckId);
    if (!row) return null;
    return {
      id: row.id,
      cohortId: row.cohort_id,
      deckId: row.deck_id,
      slideNumber: row.slide_number,
      updatedAt: row.updated_at,
    };
  }

  async upsert(input: CreateProgressInput): Promise<Progress> {
    await api.recordProgress(input.cohortId, input.deckId, input.slideNumber);
    return {
      id: `${input.cohortId}-${input.deckId}`,
      cohortId: input.cohortId,
      deckId: input.deckId,
      slideNumber: input.slideNumber,
      updatedAt: new Date().toISOString(),
    };
  }
}
