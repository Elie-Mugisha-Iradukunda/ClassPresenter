import type {
  Assignment,
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from './assignment.entity';

export interface AssignmentRepository {
  listByCohort(cohortId: string): Promise<Assignment[]>;
  get(id: string): Promise<Assignment | null>;
  create(input: CreateAssignmentInput): Promise<Assignment>;
  update(id: string, input: UpdateAssignmentInput): Promise<Assignment | null>;
  delete(id: string): Promise<boolean>;
  upcoming(cohortId: string, daysAhead: number): Promise<Assignment[]>;
}
