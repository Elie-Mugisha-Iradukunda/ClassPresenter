import type { Deck, CreateDeckInput, UpdateDeckInput } from './deck.entity';

export interface DeckRepository {
  get(id: string): Promise<Deck | null>;
  listByCohort(cohortId: string): Promise<Deck[]>;
  create(input: CreateDeckInput): Promise<Deck>;
  update(id: string, input: UpdateDeckInput): Promise<Deck | null>;
  getOrCreate(id: string, name: string, totalSlides: number, cohortId: string, filePath: string | null, fileType: 'pdf' | 'pptx' | 'ppt' | null): Promise<Deck>;
  delete(id: string): Promise<boolean>;
}
