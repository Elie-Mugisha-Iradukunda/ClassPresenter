import Database from 'better-sqlite3';
import type { AssignmentRepository } from '../../../src/domain/assignments/assignment.repository';
import type {
  Assignment,
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from '../../../src/domain/assignments/assignment.entity';
import { isOverdue, daysUntil } from '../../../src/domain/assignments/assignment.entity';

export class AssignmentRepositorySqlite implements AssignmentRepository {
  constructor(private readonly db: Database.Database) {}

  listByCohort(cohortId: string): Promise<Assignment[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM assignments WHERE cohort_id = ? ORDER BY due_date ASC, created_at DESC'
      )
      .all(cohortId) as Array<{
        id: string;
        cohort_id: string;
        title: string;
        description: string | null;
        release_date: string | null;
        due_date: string | null;
        created_at: string;
        updated_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  get(id: string): Promise<Assignment | null> {
    const row = this.db
      .prepare('SELECT * FROM assignments WHERE id = ?')
      .get(id) as
      | {
          id: string;
          cohort_id: string;
          title: string;
          description: string | null;
          release_date: string | null;
          due_date: string | null;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  create(input: CreateAssignmentInput): Promise<Assignment> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO assignments (id, cohort_id, title, description, release_date, due_date, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        input.cohortId,
        input.title,
        input.description ?? null,
        input.releaseDate ?? null,
        input.dueDate ?? null,
        now,
        now
      );
    return Promise.resolve({
      id: input.id,
      cohortId: input.cohortId,
      title: input.title,
      description: input.description ?? null,
      releaseDate: input.releaseDate ?? null,
      dueDate: input.dueDate ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(id: string, input: UpdateAssignmentInput): Promise<Assignment | null> {
    return this.get(id).then((existing) => {
      if (!existing) return null;

      const now = new Date().toISOString();
      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.title !== undefined) {
        updates.push('title = ?');
        values.push(input.title);
      }
      if (input.description !== undefined) {
        updates.push('description = ?');
        values.push(input.description);
      }
      if (input.releaseDate !== undefined) {
        updates.push('release_date = ?');
        values.push(input.releaseDate);
      }
      if (input.dueDate !== undefined) {
        updates.push('due_date = ?');
        values.push(input.dueDate);
      }
      updates.push('updated_at = ?');
      values.push(now);
      values.push(id);

      this.db
        .prepare(`UPDATE assignments SET ${updates.join(', ')} WHERE id = ?`)
        .run(...values);

      return Promise.resolve({
        ...existing,
        ...(input.title !== undefined && { title: input.title }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.releaseDate !== undefined && { releaseDate: input.releaseDate }),
        ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
        updatedAt: now,
      });
    });
  }

  delete(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM assignments WHERE id = ?').run(id);
    return Promise.resolve(result.changes > 0);
  }

  upcoming(cohortId: string, daysAhead: number): Promise<Assignment[]> {
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + daysAhead);
    const dateStr = sevenDaysFromNow.toISOString().split('T')[0];

    const rows = this.db
      .prepare(
        `SELECT * FROM assignments
         WHERE cohort_id = ? AND due_date IS NOT NULL AND due_date <= ?
         ORDER BY due_date ASC`
      )
      .all(cohortId, dateStr) as Array<{
        id: string;
        cohort_id: string;
        title: string;
        description: string | null;
        release_date: string | null;
        due_date: string | null;
        created_at: string;
        updated_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  private mapRow(row: {
    id: string;
    cohort_id: string;
    title: string;
    description: string | null;
    release_date: string | null;
    due_date: string | null;
    created_at: string;
    updated_at: string;
  }): Assignment {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      title: row.title,
      description: row.description,
      releaseDate: row.release_date,
      dueDate: row.due_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
