export type CohortType = 'Day' | 'Evening' | 'Weekend';

export interface Cohort {
  id: string;
  name: string;
  type: CohortType;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCohortInput {
  id: string;
  name: string;
  type: CohortType;
}

export interface UpdateCohortInput {
  name?: string;
  type?: CohortType;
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
    createdAt: now,
    updatedAt: now,
  };
}
