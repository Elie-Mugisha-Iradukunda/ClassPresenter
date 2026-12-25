import Database from 'better-sqlite3';
import type { DeckRepository } from '../../../src/domain/decks/deck.repository';
import type { Deck, CreateDeckInput, UpdateDeckInput } from '../../../src/domain/decks/deck.entity';

export class DeckRepositorySqlite implements DeckRepository {
  constructor(private readonly db: Database.Database) {}

  get(id: string): Promise<Deck | null> {
    const row = this.db
      .prepare('SELECT * FROM decks WHERE id = ?')
      .get(id) as
      | {
          id: string;
          cohort_id: string;
          name: string;
          total_slides: number;
          file_path: string;
          file_type: string;
          created_at: string;
          updated_at: string;
        }
      | undefined;
    return Promise.resolve(row ? this.mapRow(row) : null);
  }

  listByCohort(cohortId: string): Promise<Deck[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM decks WHERE cohort_id = ? ORDER BY name ASC'
      )
      .all(cohortId) as Array<{
        id: string;
        cohort_id: string;
        name: string;
        total_slides: number;
        file_path: string;
        file_type: string;
        created_at: string;
        updated_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  create(input: CreateDeckInput): Promise<Deck> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO decks (id, cohort_id, name, total_slides, file_path, file_type, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        input.cohortId,
        input.name,
        input.totalSlides,
        input.filePath,
        input.fileType,
        now,
        now
      );
    return Promise.resolve({
      id: input.id,
      cohortId: input.cohortId,
      name: input.name,
      totalSlides: input.totalSlides,
      filePath: input.filePath,
      fileType: input.fileType,
      createdAt: now,
      updatedAt: now,
    });
  }

  update(id: string, input: UpdateDeckInput): Promise<Deck | null> {
    return this.get(id).then((existing) => {
      if (!existing) return null;

      const now = new Date().toISOString();
      const updates: string[] = [];
      const values: unknown[] = [];

      if (input.name !== undefined) {
        updates.push('name = ?');
        values.push(input.name);
      }
      if (input.totalSlides !== undefined) {
        updates.push('total_slides = ?');
        values.push(input.totalSlides);
      }
      if (input.filePath !== undefined) {
        updates.push('file_path = ?');
        values.push(input.filePath);
      }
      if (input.fileType !== undefined) {
        updates.push('file_type = ?');
        values.push(input.fileType);
      }
      updates.push('updated_at = ?');
      values.push(now);
      values.push(id);

      this.db
        .prepare(`UPDATE decks SET ${updates.join(', ')} WHERE id = ?`)
        .run(...values);

      return Promise.resolve({
        ...existing,
        ...(input.name !== undefined && { name: input.name }),
        ...(input.totalSlides !== undefined && { totalSlides: input.totalSlides }),
        ...(input.filePath !== undefined && { filePath: input.filePath }),
        ...(input.fileType !== undefined && { fileType: input.fileType }),
        updatedAt: now,
      });
    });
  }

  async getOrCreate(id: string, name: string, totalSlides: number, cohortId: string, filePath: string, fileType: 'pdf' | 'pptx' | 'ppt'): Promise<Deck> {
    const existing = await this.get(id);
    if (existing) return existing;
    return this.create({ id, cohortId, name, totalSlides, filePath, fileType });
  }

  delete(id: string): Promise<boolean> {
    const result = this.db.prepare('DELETE FROM decks WHERE id = ?').run(id);
    return Promise.resolve(result.changes > 0);
  }

  private mapRow(row: {
    id: string;
    cohort_id: string;
    name: string;
    total_slides: number;
    file_path: string;
    file_type: string;
    created_at: string;
    updated_at: string;
  }): Deck {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      name: row.name,
      totalSlides: row.total_slides,
      filePath: row.file_path,
      fileType: row.file_type as 'pdf' | 'pptx' | 'ppt',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
