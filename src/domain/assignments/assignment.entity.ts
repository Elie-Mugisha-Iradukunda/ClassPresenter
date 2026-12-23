export interface Assignment {
  id: string;
  cohortId: string;
  title: string;
  description: string | null;
  releaseDate: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAssignmentInput {
  id: string;
  cohortId: string;
  title: string;
  description?: string;
  releaseDate?: string;
  dueDate?: string;
}

export interface UpdateAssignmentInput {
  title?: string;
  description?: string | null;
  releaseDate?: string | null;
  dueDate?: string | null;
}

export function isOverdue(dueDate: string | null): boolean {
  if (!dueDate) return false;
  return new Date(dueDate) < new Date();
}

export function daysUntil(dueDate: string | null): number {
  if (!dueDate) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dueDate);
  target.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function createAssignment(input: CreateAssignmentInput, now: string): Assignment {
  if (!input.title.trim()) {
    throw new Error('Assignment title is required');
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    title: input.title.trim(),
    description: input.description ?? null,
    releaseDate: input.releaseDate ?? null,
    dueDate: input.dueDate ?? null,
    createdAt: now,
    updatedAt: now,
  };
}
