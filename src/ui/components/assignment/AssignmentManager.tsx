import { useState, useEffect, useCallback } from 'react';
import type { Assignment } from '../../../domain/assignments/assignment.entity';
import { AssignmentRepositoryIpc } from '../../../adapters/ipc/assignment.ipc';
import { formatShortDate } from '../../utils/format';
import { EditIcon, PlusIcon, TrashIcon } from '../common/Icons';

const assignmentRepo = new AssignmentRepositoryIpc();

interface AssignmentManagerProps {
  cohortId: string;
}

export function AssignmentManager({ cohortId }: AssignmentManagerProps) {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    id: '',
    title: '',
    description: '',
    release_date: '',
    due_date: '',
  });
  const [message, setMessage] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const notify = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setMessage({ text, kind });
    setTimeout(() => {
      setMessage((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  const loadAssignments = useCallback(async () => {
    try {
      const data = await assignmentRepo.listByCohort(cohortId);
      setAssignments(data);
    } catch (err) {
      notify('Error loading assignments: ' + (err as Error).message, 'err');
    }
  }, [cohortId, notify]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      notify('Please enter an assignment title.', 'err');
      return;
    }
    if (formData.release_date && formData.due_date && formData.due_date < formData.release_date) {
      notify('Due date cannot be earlier than the release date.', 'err');
      return;
    }

    try {
      if (editingId && editingId !== 'new') {
        await assignmentRepo.update(editingId, {
          title: formData.title.trim(),
          description: formData.description.trim() || null,
          releaseDate: formData.release_date || null,
          dueDate: formData.due_date || null,
        });
        notify('Assignment updated.');
      } else {
        await assignmentRepo.create({
          id: `assign-${Date.now()}`,
          cohortId,
          title: formData.title.trim(),
          description: formData.description.trim() || undefined,
          releaseDate: formData.release_date || undefined,
          dueDate: formData.due_date || undefined,
        });
        notify('Assignment created.');
      }

      setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
      setEditingId(null);
      await loadAssignments();
    } catch (err) {
      notify('Error saving assignment: ' + (err as Error).message, 'err');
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

  const handleDelete = async (id: string) => {
    try {
      await assignmentRepo.delete(id);
      setConfirmDeleteId(null);
      notify('Assignment deleted.');
      await loadAssignments();
    } catch (err) {
      notify('Error deleting assignment: ' + (err as Error).message, 'err');
    }
  };

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  return (
    <div className="bg-white rounded-xl border border-[#d8e0ea] p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Assignments</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track release and due dates for this cohort.
          </p>
        </div>
        {!editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId('new');
              setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
            }}
            className="inline-flex items-center gap-1 bg-[#0f172a] text-white px-3 py-1.5 rounded-lg hover:bg-[#1e293b] transition text-xs font-medium"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            Add Assignment
          </button>
        )}
      </div>

      {editingId && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mb-4 p-4 bg-[#f8fafc] border border-slate-200 rounded-lg space-y-3"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            {editingId === 'new' ? 'New Assignment' : 'Edit Assignment'}
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Chapter 5 Reading"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Release Date</label>
              <input
                type="date"
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.release_date}
                onChange={(e) => setFormData({ ...formData, release_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea
              className="w-full bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              placeholder="Instructions or notes for this cohort"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="bg-[#0f172a] text-white px-3.5 py-1.5 rounded-md hover:bg-[#1e293b] transition text-xs font-medium"
            >
              {editingId === 'new' ? 'Create' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
              }}
              className="bg-slate-200 text-slate-700 px-3.5 py-1.5 rounded-md hover:bg-slate-300 transition text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {assignments.length === 0 && !editingId ? (
        <p className="text-xs text-slate-500 text-center py-6 bg-[#f8fafc] rounded-lg border border-dashed border-[#cbd5e1]">
          No assignments for this cohort yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {assignments.map((a) => {
            const isOverdue = a.dueDate ? new Date(`${a.dueDate}T23:59:59`) < todayStart : false;
            const confirming = confirmDeleteId === a.id;
            return (
              <div key={a.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-slate-900">{a.title}</span>
                    {isOverdue && (
                      <span className="text-[10px] font-medium bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded-full">
                        Overdue
                      </span>
                    )}
                  </div>
                  {a.description && (
                    <p className="text-xs text-slate-500 mt-0.5">{a.description}</p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    Released: {formatShortDate(a.releaseDate)} · Due: {formatShortDate(a.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDelete(a.id)}
                        className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-medium hover:bg-red-700"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded bg-slate-100 text-slate-600 text-[11px] hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEdit(a)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition"
                        title="Edit assignment"
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(a.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete assignment"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {message && (
        <p
          className={`mt-3 text-xs px-3 py-1.5 rounded-md border ${
            message.kind === 'err'
              ? 'bg-red-50 text-red-700 border-red-200'
              : 'bg-accent-100/60 text-accent-700 border-accent-600/20'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
