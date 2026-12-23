import { useState, useEffect, useCallback } from 'react';
import type { Assignment } from '../../../domain/assignments/assignment.entity';
import { AssignmentRepositoryIpc } from '../../../adapters/ipc/assignment.ipc';

const assignmentRepo = new AssignmentRepositoryIpc();

interface AssignmentManagerProps {
  cohortId: string;
}

export function AssignmentManager({ cohortId }: AssignmentManagerProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    id: '',
    title: '',
    description: '',
    release_date: '',
    due_date: '',
  });
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadAssignments();
  }, [cohortId, assignmentRepo]);

  const loadAssignments = useCallback(async () => {
    try {
      const data = await assignmentRepo.listByCohort(cohortId);
      setAssignments(data);
    } catch (err) {
      setMessage('Error loading assignments: ' + (err as Error).message);
    }
  }, [cohortId, assignmentRepo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title) {
      setMessage('Please enter an assignment title.');
      return;
    }

    try {
      if (editingId) {
        await assignmentRepo.update(editingId, {
          title: formData.title,
          description: formData.description || undefined,
          releaseDate: formData.release_date || undefined,
          dueDate: formData.due_date || undefined,
        });
        setMessage('Assignment updated.');
      } else {
        const newId = `assign-${Date.now()}`;
        await assignmentRepo.create({
          id: newId,
          cohortId,
          title: formData.title,
          description: formData.description || undefined,
          releaseDate: formData.release_date || undefined,
          dueDate: formData.due_date || undefined,
        });
        setMessage('Assignment created.');
      }

      setFormData({
        id: '',
        title: '',
        description: '',
        release_date: '',
        due_date: '',
      });
      setEditingId(null);
      await loadAssignments();
    } catch (err) {
      setMessage('Error saving assignment: ' + (err as Error).message);
    }
  };

  const handleEdit = (assignment: Assignment) => {
    setEditingId(assignment.id);
    setFormData({
      id: assignment.id,
      title: assignment.title,
      description: assignment.description || '',
      release_date: assignment.releaseDate || '',
      due_date: assignment.dueDate || '',
    });
  };

  const handleCancel = () => {
    setEditingId(null);
    setFormData({
      id: '',
      title: '',
      description: '',
      release_date: '',
      due_date: '',
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this assignment?')) return;
    try {
      await assignmentRepo.delete(id);
      setMessage('Assignment deleted.');
      await loadAssignments();
    } catch (err) {
      setMessage('Error deleting assignment: ' + (err as Error).message);
    }
  };

  const isOverdue = (dueDate: string | null): boolean => {
    if (!dueDate) return false;
    return new Date(dueDate) < new Date();
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Assignments</h2>
          <p className="text-sm text-brand-600">
            Per-cohort assignments with release and due dates
          </p>
        </div>
        {!editingId && (
          <button
            onClick={() => {
              setEditingId('new');
              setFormData({
                id: '',
                title: '',
                description: '',
                release_date: '',
                due_date: '',
              });
            }}
            className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm"
          >
            + Add Assignment
          </button>
        )}
      </div>

      {editingId && (
        <div className="mb-6 p-4 bg-brand-50 border border-brand-200 rounded-lg">
          <h3 className="text-sm font-semibold text-brand-900 mb-3">
            {editingId === 'new' ? 'New Assignment' : 'Edit Assignment'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-brand-700 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                  placeholder="e.g., Chapter 5 Reading"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-brand-700 mb-1">
                  Due Date
                </label>
                <input
                  type="date"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={formData.due_date}
                  onChange={(e) =>
                    setFormData({ ...formData, due_date: e.target.value })
                  }
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-brand-700 mb-1">
                Description
              </label>
              <textarea
                className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                rows={2}
                placeholder="e.g., Read pages 120-150 and answer questions 1-5"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm"
              >
                {editingId === 'new' ? 'Create' : 'Save'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="bg-brand-400 text-white px-4 py-2 rounded hover:bg-brand-500 transition text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {assignments.length === 0 && !editingId ? (
        <p className="text-brand-600 text-center py-8">
          No assignments for this cohort yet. Click "+ Add Assignment" to create one.
        </p>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Title</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Due Date</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Released</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Description</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Actions</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a.id} className="hover:bg-brand-50">
                <td className="border border-brand-200 px-4 py-2">
                  <div className="font-medium text-brand-900">{a.title}</div>
                  {a.dueDate && new Date(a.dueDate) < new Date() && (
                    <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded ml-2">
                      Overdue
                    </span>
                  )}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm">
                  {a.dueDate || <span className="text-brand-400">—</span>}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm">
                  {a.releaseDate || <span className="text-brand-400">—</span>}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm text-brand-600">
                  {a.description || <span className="text-brand-400">—</span>}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm">
                  <button
                    onClick={() => handleEdit(a)}
                    className="text-brand-600 hover:text-brand-800 underline underline-offset-4"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(a.id)}
                    className="ml-3 text-red-600 hover:text-red-800 underline underline-offset-4"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {message && (
        <p className="mt-4 text-brand-600 text-sm">{message}</p>
      )}
    </div>
  );
}
