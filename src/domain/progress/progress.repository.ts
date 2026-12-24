import type { Progress, CreateProgressInput, UpdateProgressInput } from './progress.entity';

export interface ProgressRepository {
  listByCohort(cohortId: string): Promise<Progress[]>;
  get(cohortId: string, deckId: string): Promise<Progress | null>;
  upsert(input: CreateProgressInput): Promise<Progress>;
}
