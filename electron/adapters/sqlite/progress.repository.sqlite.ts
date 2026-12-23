import Database from 'better-sqlite3';
import type { ProgressRepository } from '../../../src/domain/progress/progress.repository';
import type { Progress, CreateProgressInput } from '../../../src/domain/progress/progress.entity';

export class ProgressRepositorySqlite implements ProgressRepository {
  constructor(private readonly db: Database.Database) {}

  listByCohort(cohortId: string): Promise<Progress[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM progress WHERE cohort_id = ? ORDER BY updated_at DESC'
      )
      .all(cohortId) as Array<{
        id: string;
        cohort_id: string;
        deck_id: string;
        slide_number: number;
        updated_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  get(cohortId: string, deckId: string): Promise<Progress | null> {
    const row = this.db
      .prepare(
        'SELECT * FROM progress WHERE cohort_id = ? AND deck_id = ?'
      )
      .get(cohortId, deckId) as
      | {
          id: string;
          cohort_id: string;
          deck_id: string;
          slide_number: number;
          updated_at: string;
        }
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  upsert(input: CreateProgressInput): Promise<Progress> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO progress (id, cohort_id, deck_id, slide_number, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(cohort_id, deck_id) DO UPDATE SET
           slide_number = excluded.slide_number,
           updated_at = excluded.updated_at`
      )
      .run(
        `${input.cohortId}-${input.deckId}`,
        input.cohortId,
        input.deckId,
        input.slideNumber,
        now
      );
    return Promise.resolve({
      id: `${input.cohortId}-${input.deckId}`,
      cohortId: input.cohortId,
      deckId: input.deckId,
      slideNumber: input.slideNumber,
      updatedAt: now,
    });
  }

  private mapRow(row: {
    id: string;
    cohort_id: string;
    deck_id: string;
    slide_number: number;
    updated_at: string;
  }): Progress {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      deckId: row.deck_id,
      slideNumber: row.slide_number,
      updatedAt: row.updated_at,
    };
  }
}
