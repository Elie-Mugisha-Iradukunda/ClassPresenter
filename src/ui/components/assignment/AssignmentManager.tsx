import { useState, useEffect, useCallback } from 'react';
import type { Assignment } from '../../../domain/assignments/assignment.entity';
import { AssignmentRepositoryIpc } from '../../../adapters/ipc/assignment.ipc';
import { formatShortDate } from '../../utils/format';
import { EditIcon, PlusIcon, TrashIcon } from '../common/Icons';
import { useT } from '../../../i18n/LanguageProvider';

const assignmentRepo = new AssignmentRepositoryIpc();

interface AssignmentManagerProps {
  cohortId: string;
}

export function AssignmentManager({ cohortId }: AssignmentManagerProps) {
  const { t, lang } = useT();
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
      notify(t('assign.errorLoad', { msg: (err as Error).message }), 'err');
    }
  }, [cohortId, notify, t]);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      notify(t('assign.needTitle'), 'err');
      return;
    }
    if (formData.release_date && formData.due_date && formData.due_date < formData.release_date) {
      notify(t('assign.dueBeforeRelease'), 'err');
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
        notify(t('assign.updated'));
      } else {
        await assignmentRepo.create({
          id: `assign-${Date.now()}`,
          cohortId,
          title: formData.title.trim(),
          description: formData.description.trim() || undefined,
          releaseDate: formData.release_date || undefined,
          dueDate: formData.due_date || undefined,
        });
        notify(t('assign.created'));
      }

      setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
      setEditingId(null);
      await loadAssignments();
    } catch (err) {
      notify(t('assign.errorSave', { msg: (err as Error).message }), 'err');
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
      notify(t('assign.deleted'));
      await loadAssignments();
    } catch (err) {
      notify(t('assign.errorDelete', { msg: (err as Error).message }), 'err');
    }
  };

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  return (
    <div className="bg-surface rounded-xl border border-line p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-fg">{t('assign.title')}</h2>
          <p className="text-xs text-muted mt-0.5">{t('assign.subtitle')}</p>
        </div>
        {!editingId && (
          <button
            type="button"
            onClick={() => {
              setEditingId('new');
              setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
            }}
            className="inline-flex items-center gap-1 bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary-hover transition text-xs font-medium"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {t('assign.add')}
          </button>
        )}
      </div>

      {editingId && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mb-4 p-4 bg-surface-2 border border-line rounded-lg space-y-3"
        >
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
            {editingId === 'new' ? t('assign.newTitle') : t('assign.editTitle')}
          </h3>
          <div>
            <label className="block text-xs font-medium text-fg-soft mb-1">{t('assign.titleLabel')} *</label>
            <input
              type="text"
              className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder={t('assign.titlePlaceholder')}
              autoFocus
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">{t('assign.releaseDate')}</label>
              <input
                type="date"
                className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.release_date}
                onChange={(e) => setFormData({ ...formData, release_date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-soft mb-1">{t('assign.dueDate')}</label>
              <input
                type="date"
                className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                value={formData.due_date}
                onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-fg-soft mb-1">{t('assign.description')}</label>
            <textarea
              className="w-full bg-surface border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              placeholder={t('assign.descriptionPlaceholder')}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="bg-primary text-white px-3.5 py-1.5 rounded-md hover:bg-primary-hover transition text-xs font-medium"
            >
              {editingId === 'new' ? t('assign.create') : t('common.saveChanges')}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setFormData({ id: '', title: '', description: '', release_date: '', due_date: '' });
              }}
              className="bg-line text-fg-soft px-3.5 py-1.5 rounded-md hover:bg-line-strong transition text-xs font-medium"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      )}

      {assignments.length === 0 && !editingId ? (
        <p className="text-xs text-muted text-center py-6 bg-surface-2 rounded-lg border border-dashed border-line-strong">
          {t('assign.empty')}
        </p>
      ) : (
        <div className="divide-y divide-line">
          {assignments.map((a) => {
            const isOverdue = a.dueDate ? new Date(`${a.dueDate}T23:59:59`) < todayStart : false;
            const confirming = confirmDeleteId === a.id;
            return (
              <div key={a.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-fg">{a.title}</span>
                    {isOverdue && (
                      <span className="text-[10px] font-medium bg-danger-soft text-danger border border-danger-border px-1.5 py-0.5 rounded-full">
                        {t('home.overdue')}
                      </span>
                    )}
                  </div>
                  {a.description && (
                    <p className="text-xs text-muted mt-0.5">{a.description}</p>
                  )}
                  <p className="text-[11px] text-muted mt-1 tabular-nums">
                    {t('assign.releasedDue', {
                      released: formatShortDate(a.releaseDate, lang),
                      due: formatShortDate(a.dueDate, lang),
                    })}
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
                        {t('common.delete')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded bg-surface-3 text-muted text-[11px] hover:bg-line"
                      >
                        {t('common.cancel')}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => handleEdit(a)}
                        className="p-1.5 rounded-md text-faint hover:text-fg hover:bg-surface-3 transition"
                        title={t('assign.editBtn')}
                      >
                        <EditIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(a.id)}
                        className="p-1.5 rounded-md text-faint hover:text-danger hover:bg-danger-soft transition"
                        title={t('assign.deleteBtn')}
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
              ? 'bg-danger-soft text-danger border-danger-border'
              : 'bg-sky-soft/60 text-sky border-accent-600/20'
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
