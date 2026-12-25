export type CohortType = 'Day' | 'Evening' | 'Weekend';

export interface Cohort {
  id: string;
  name: string;
  type: CohortType;
  scheduleDate?: string; // YYYY-MM-DD, optional
  scheduleTime?: string; // HH:MM, optional
  createdAt: string;
  updatedAt: string;
}

export interface CreateCohortInput {
  id: string;
  name: string;
  type: CohortType;
  scheduleDate?: string;
  scheduleTime?: string;
}

export interface UpdateCohortInput {
  name?: string;
  type?: CohortType;
  scheduleDate?: string;
  scheduleTime?: string;
}

export function isValidCohortType(type: string): type is CohortType {
  return type === 'Day' || type === 'Evening' || type === 'Weekend';
}

export function createCohort(input: CreateCohortInput, now: string): Cohort {
  if (!isValidCohortType(input.type)) {
    throw new Error(`Invalid cohort type: ${input.type}`);
  }
  if (!input.name.trim()) {
    throw new Error('Cohort name is required');
  }
  return {
    id: input.id,
    name: input.name.trim(),
    type: input.type,
    scheduleDate: input.scheduleDate ?? undefined,
    scheduleTime: input.scheduleTime ?? undefined,
    createdAt: now,
    updatedAt: now,
  };
}
