import type { AssignmentRepository } from '../../domain/assignments/assignment.repository';
import type {
  Assignment,
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from '../../domain/assignments/assignment.entity';

const api = window.electronAPI;

export class AssignmentRepositoryIpc implements AssignmentRepository {
  async listByCohort(cohortId: string): Promise<Assignment[]> {
    return api.listAssignments(cohortId);
  }

  async get(id: string): Promise<Assignment | null> {
    return api.getAssignment(id);
  }

  async create(input: CreateAssignmentInput): Promise<Assignment> {
    return api.createAssignment({
      id: input.id,
      cohortId: input.cohortId,
      title: input.title,
      description: input.description,
      releaseDate: input.releaseDate,
      dueDate: input.dueDate,
    });
  }

  async update(id: string, input: UpdateAssignmentInput): Promise<Assignment | null> {
    return api.updateAssignment(id, {
      ...(input.title !== undefined && { title: input.title }),
      ...(input.description !== undefined && { description: input.description }),
      ...(input.releaseDate !== undefined && { releaseDate: input.releaseDate }),
      ...(input.dueDate !== undefined && { dueDate: input.dueDate }),
    });
  }

  async delete(id: string): Promise<boolean> {
    return api.deleteAssignment(id);
  }

  async upcoming(cohortId: string, daysAhead: number): Promise<Assignment[]> {
    const all = await this.listByCohort(cohortId);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() + daysAhead);
    return all.filter((a) => {
      if (!a.dueDate) return false;
      return new Date(a.dueDate) <= cutoff;
    });
  }
}
