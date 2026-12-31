import type { ProgressRepository } from '../../domain/progress/progress.repository';
import type { Progress, CreateProgressInput } from '../../domain/progress/progress.entity';

const api = window.electronAPI;

export class ProgressRepositoryIpc implements ProgressRepository {
  async listByCohort(cohortId: string): Promise<Progress[]> {
    return api.listProgressForCohort(cohortId);
  }

  async get(cohortId: string, deckId: string): Promise<Progress | null> {
    return api.getProgress(cohortId, deckId);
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
