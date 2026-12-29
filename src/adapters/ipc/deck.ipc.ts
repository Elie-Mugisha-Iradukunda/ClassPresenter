import type { DeckRepository } from '../../domain/decks/deck.repository';
import type { Deck, CreateDeckInput } from '../../domain/decks/deck.entity';

const api = window.electronAPI;

export class DeckRepositoryIpc implements DeckRepository {
  async get(id: string): Promise<Deck | null> {
    const row = await api.deckGet(id);
    if (!row) return null;
    return {
      id: row.id,
      cohortId: row.cohortId,
      name: row.name,
      totalSlides: row.totalSlides,
      filePath: row.filePath,
      fileType: row.fileType as 'pdf' | null,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async listByCohort(cohortId: string): Promise<Deck[]> {
    const rows = await api.deckListByCohort(cohortId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohortId,
      name: r.name,
      totalSlides: r.totalSlides,
      filePath: r.filePath,
      fileType: r.fileType as 'pdf' | null,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async create(input: CreateDeckInput): Promise<Deck> {
    const result = await api.deckGetOrCreate(
      input.id,
      input.name,
      input.totalSlides,
      input.cohortId,
      input.filePath,
      input.fileType
    );
    return {
      id: result.id,
      cohortId: result.cohortId,
      name: result.name,
      totalSlides: result.totalSlides,
      filePath: result.filePath,
      fileType: result.fileType as 'pdf' | null,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };
  }

  async update(id: string, input: { name?: string; totalSlides?: number; filePath?: string | null; fileType?: 'pdf' | null }): Promise<Deck | null> {
    if (input.totalSlides !== undefined) {
      await api.deckUpdateTotalSlides(id, input.totalSlides);
    }
    return this.get(id);
  }

  async getOrCreate(id: string, name: string, totalSlides: number, cohortId: string, filePath: string | null, fileType: 'pdf' | null): Promise<Deck> {
    return this.create({ id, cohortId, name, totalSlides, filePath, fileType });
  }

  async delete(id: string): Promise<boolean> {
    const result = await api.deckDelete(id);
    // The IPC handler returns a plain boolean (result.changes > 0)
    return result === true;
  }

  async importFile(cohortId: string): Promise<{ success: boolean; cancelled?: boolean; decks?: Deck[] }> {
    const result = await api.deckImportFile(cohortId);
    if (result.cancelled) return { success: false, cancelled: true };
    return {
      success: Boolean(result.success),
      decks: result.decks?.map((d) => ({
        id: d.id,
        cohortId: d.cohortId,
        name: d.name,
        totalSlides: d.totalSlides,
        filePath: d.filePath,
        fileType: d.fileType as 'pdf' | null,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })) || []
    };
  }

  async importFiles(
    cohortId: string,
    filePaths: string[]
  ): Promise<{ success: boolean; decks?: Deck[] }> {
    const result = await api.deckImportFiles(cohortId, filePaths);
    return {
      success: Boolean(result.success),
      decks: result.decks?.map((d) => ({
        id: d.id,
        cohortId: d.cohortId,
        name: d.name,
        totalSlides: d.totalSlides,
        filePath: d.filePath,
        fileType: d.fileType as 'pdf' | null,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      })) || []
    };
  }

  async selectFiles(): Promise<{ success: boolean; cancelled?: boolean; filePaths?: string[]; fileNames?: string[] }> {
    const result = await api.deckSelectFiles();
    if (result.cancelled) return { success: false, cancelled: true };
    return {
      success: Boolean(result.success),
      filePaths: result.filePaths || [],
      fileNames: result.fileNames || [],
    };
  }
}
