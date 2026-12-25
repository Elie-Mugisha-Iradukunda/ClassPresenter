import type { DeckRepository } from '../../domain/decks/deck.repository';
import type { Deck, CreateDeckInput } from '../../domain/decks/deck.entity';

const api = window.electronAPI;

export class DeckRepositoryIpc implements DeckRepository {
  async get(id: string): Promise<Deck | null> {
    const row = await api.deckGet(id);
    if (!row) return null;
    return {
      id: row.id,
      cohortId: row.cohort_id,
      name: row.name,
      totalSlides: row.total_slides,
      filePath: row.file_path,
      fileType: row.file_type as 'pdf' | 'pptx' | 'ppt' | null,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async listByCohort(cohortId: string): Promise<Deck[]> {
    const rows = await api.deckListByCohort(cohortId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohort_id,
      name: r.name,
      totalSlides: r.total_slides,
      filePath: r.file_path,
      fileType: r.file_type as 'pdf' | 'pptx' | 'ppt' | null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async create(input: CreateDeckInput): Promise<Deck> {
    const result = await api.deckGetOrCreate(
      input.id,
      input.name,
      input.totalSlides,
      input.cohortId
    );
    return {
      id: result.id,
      cohortId: result.cohort_id,
      name: result.name,
      totalSlides: result.total_slides,
      filePath: result.file_path,
      fileType: result.file_type as 'pdf' | 'pptx' | 'ppt' | null,
      createdAt: result.created_at,
      updatedAt: result.updated_at,
    };
  }

  async update(id: string, input: { name?: string; totalSlides?: number; filePath?: string | null; fileType?: 'pdf' | 'pptx' | 'ppt' | null }): Promise<Deck | null> {
    if (input.totalSlides !== undefined) {
      await api.deckUpdateTotalSlides(id, input.totalSlides);
    }
    return this.get(id);
  }

  async getOrCreate(id: string, name: string, totalSlides: number, cohortId: string, filePath: string | null, fileType: 'pdf' | 'pptx' | 'ppt' | null): Promise<Deck> {
    return this.create({ id, cohortId, name, totalSlides, filePath, fileType });
  }

  async delete(id: string): Promise<boolean> {
    const result = await api.deckDelete(id);
    const changes = (result as { changes?: number })?.changes;
    return changes != null && changes > 0;
  }

  async importFile(cohortId: string): Promise<{ success: boolean; cancelled?: boolean; decks?: Deck[] }> {
    const result = await api.deckImportFile(cohortId);
    if (result.cancelled) return { success: false, cancelled: true };
    return {
      success: result.success,
      decks: result.decks?.map((d: any) => ({
        id: d.id,
        cohortId: d.cohort_id,
        name: d.name,
        totalSlides: d.total_slides,
        filePath: d.file_path,
        fileType: d.file_type as 'pdf' | 'pptx' | 'ppt' | null,
        createdAt: d.created_at,
        updatedAt: d.updated_at,
      })) || []
    };
  }
}