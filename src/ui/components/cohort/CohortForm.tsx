import { useState, useCallback } from 'react';
import type { CohortType } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';

const cohortRepo = new CohortRepositoryIpc();

interface CohortFormProps {
  onCreate: (cohortId: string) => void;
}

export function CohortForm({ onCreate }: CohortFormProps) {
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<CohortType>('Day');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);

  const generateId = useCallback((name: string): string => {
    return (
      name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'cohort'
    );
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setMessage('Cohort name is required.');
      return;
    }
    setCreating(true);
    try {
      const id = generateId(newName);
      await cohortRepo.create({
        id,
        name: newName.trim(),
        type: newType,
        scheduleDate: scheduleDate || undefined,
        scheduleTime: scheduleTime || undefined,
      });
      setMessage(`Created cohort "${newName}"`);
      setNewName('');
      setScheduleDate('');
      setScheduleTime('');
      onCreate(id);
    } catch (err) {
      setMessage('Error creating cohort: ' + (err as Error).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-semibold mb-4">Add New Cohort</h2>
      <p className="text-sm text-brand-600 mb-4">
        Create a cohort to start teaching. Add course materials (PDFs) after creating.
      </p>
      <form onSubmit={handleCreate} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium mb-1">Cohort Name</label>
            <input
              type="text"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Day Cohort 2027"
              required
            />
            <p className="text-xs text-brand-400 mt-1">
              Cohort ID is generated automatically from the name
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Type</label>
            <select
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={newType}
              onChange={(e) => setNewType(e.target.value as CohortType)}
            >
              <option value="Day">Day</option>
              <option value="Evening">Evening</option>
              <option value="Weekend">Weekend</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Class Date</label>
            <input
              type="date"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Class Time</label>
            <input
              type="time"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={creating || !newName.trim()}
            className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 disabled:opacity-50 transition"
          >
            {creating ? 'Creating...' : 'Create Cohort'}
          </button>
        </div>
      </form>
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
