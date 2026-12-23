export interface Progress {
  id: string;
  cohortId: string;
  deckId: string;
  slideNumber: number;
  updatedAt: string;
}

export interface CreateProgressInput {
  id: string;
  cohortId: string;
  deckId: string;
  slideNumber: number;
}

export interface UpdateProgressInput {
  slideNumber?: number;
}

export function createProgress(input: CreateProgressInput, now: string): Progress {
  if (input.slideNumber < 0) {
    throw new Error('Slide number cannot be negative');
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    deckId: input.deckId,
    slideNumber: input.slideNumber,
    updatedAt: now,
  };
}

export function updateProgress(
  progress: Progress,
  input: UpdateProgressInput,
  now: string
): Progress {
  return {
    ...progress,
    ...(input.slideNumber !== undefined && { slideNumber: input.slideNumber }),
    updatedAt: now,
  };
}
