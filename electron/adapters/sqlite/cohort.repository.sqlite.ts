import Database from 'better-sqlite3';
import type { CohortRepository } from '../../../src/domain/cohorts/cohort.repository';
import type { Cohort, CreateCohortInput, UpdateCohortInput } from '../../../src/domain/cohorts/cohort.entity';

export class CohortRepositorySqlite implements CohortRepository {
  constructor(private readonly db: Database.Database) {}

  list(): Promise<Cohort[]> {
    const rows = this.db
      .prepare('SELECT * FROM cohorts ORDER BY name')
      .all() as Array<{
        id: string;
        name: string;
        type: string;
        created_at: string;
        updated_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  get(id: string): Promise<Cohort | null> {
    const row = this.db
      .prepare('SELECT * FROM cohorts WHERE id = ?')
      .get(id) as
      | {
          id: string;
          name: string;
          type: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  create(input: CreateCohortInput): Promise<Cohort> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO cohorts (id, name, type, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(input.id, input.name, input.type, now, now);
    return Promise.resolve({
      id: input.id,
      name: input.name,
      type: input.type,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(id: string, input: UpdateCohortInput): Promise<Cohort | null> {
    const existing = this.get(id);
    return existing.then((cohort) => {
      if (!cohort) return null;

      const now = new Date().toISOString();
      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.name !== undefined) {
        updates.push('name = ?');
        values.push(input.name);
      }
      if (input.type !== undefined) {
        updates.push('type = ?');
        values.push(input.type);
      }
      updates.push('updated_at = ?');
      values.push(now);
      values.push(id);

      this.db
        .prepare(`UPDATE cohorts SET ${updates.join(', ')} WHERE id = ?`)
        .run(...values);

      return Promise.resolve({
        ...cohort,
        ...(input.name !== undefined && { name: input.name }),
        ...(input.type !== undefined && { type: input.type }),
        updatedAt: now,
      });
    });
  }

  delete(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM cohorts WHERE id = ?').run(id);
    return Promise.resolve(result.changes > 0);
  }

  private mapRow(row: {
    id: string;
    name: string;
    type: string;
    created_at: string;
    updated_at: string;
  }): Cohort {
    return {
      id: row.id,
      name: row.name,
      type: row.type as Cohort['type'],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
