import type { AssignmentRepository } from '../../domain/assignments/assignment.repository';
import type {
  Assignment,
  CreateAssignmentInput,
  UpdateAssignmentInput,
} from '../../domain/assignments/assignment.entity';
import { isOverdue, daysUntil } from '../../domain/assignments/assignment.entity';

const api = window.electronAPI;

export class AssignmentRepositoryIpc implements AssignmentRepository {
  async listByCohort(cohortId: string): Promise<Assignment[]> {
    const rows = await api.listAssignments(cohortId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohort_id,
      title: r.title,
      description: r.description,
      releaseDate: r.release_date,
      dueDate: r.due_date,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
  }

  async get(id: string): Promise<Assignment | null> {
    const row = await api.getAssignment(id);
    if (!row) return null;
    return {
      id: row.id,
      cohortId: row.cohort_id,
      title: row.title,
      description: row.description,
      releaseDate: row.release_date,
      dueDate: row.due_date,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async create(input: CreateAssignmentInput): Promise<Assignment> {
    await api.createAssignment({
      id: input.id,
      cohort_id: input.cohortId,
      title: input.title,
      description: input.description,
      release_date: input.releaseDate,
      due_date: input.dueDate,
    });
    return {
      id: input.id,
      cohortId: input.cohortId,
      title: input.title,
      description: input.description ?? null,
      releaseDate: input.releaseDate ?? null,
      dueDate: input.dueDate ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  async update(id: string, input: UpdateAssignmentInput): Promise<Assignment | null> {
    const updates: Record<string, unknown> = {};
    if (input.title !== undefined) updates.title = input.title;
    if (input.description !== undefined) updates.description = input.description;
    if (input.releaseDate !== undefined) updates.releaseDate = input.releaseDate;
    if (input.dueDate !== undefined) updates.dueDate = input.dueDate;

    const result = await api.updateAssignment(id, updates);
    if ((result as { changes: number }).changes === 0) return null;
    return this.get(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await api.deleteAssignment(id);
    return (result as { changes: number }).changes > 0;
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
