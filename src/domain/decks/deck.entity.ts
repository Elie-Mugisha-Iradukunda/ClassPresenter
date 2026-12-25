export type DeckType = 'pdf' | 'pptx' | 'ppt';

export interface Deck {
  id: string;
  cohortId: string;
  name: string;
  totalSlides: number;
  filePath: string | null;
  fileType: DeckType | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDeckInput {
  id: string;
  cohortId: string;
  name: string;
  totalSlides: number;
  filePath: string | null;
  fileType: DeckType | null;
}

export interface UpdateDeckInput {
  name?: string;
  totalSlides?: number;
  filePath?: string | null;
  fileType?: DeckType | null;
}

export function createDeck(input: CreateDeckInput, now: string): Deck {
  if (!input.name.trim()) {
    throw new Error('Deck name is required');
  }
  if (input.totalSlides < 1) {
    throw new Error('Total slides must be at least 1');
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    name: input.name.trim(),
    totalSlides: input.totalSlides,
    filePath: input.filePath ?? null,
    fileType: input.fileType ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

export function updateDeck(
  deck: Deck,
  input: UpdateDeckInput,
  now: string
): Deck {
  return {
    ...deck,
    ...(input.name !== undefined && { name: input.name.trim() }),
    ...(input.totalSlides !== undefined && { totalSlides: input.totalSlides }),
    ...(input.filePath !== undefined && { filePath: input.filePath }),
    ...(input.fileType !== undefined && { fileType: input.fileType }),
    updatedAt: now,
  };
}
