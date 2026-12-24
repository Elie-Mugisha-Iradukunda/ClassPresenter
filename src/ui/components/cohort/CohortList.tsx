import { useState, useEffect, useCallback } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';

const cohortRepo = new CohortRepositoryIpc();

interface CohortListProps {
  onSelect: (cohortId: string) => void;
  selectedId: string | null;
}

export function CohortList({ onSelect, selectedId }: CohortListProps) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadCohorts();
  }, []);

  const loadCohorts = useCallback(async () => {
    try {
      const data = await cohortRepo.list();
      setCohorts(data);
    } catch (err) {
      setMessage('Error loading cohorts: ' + (err as Error).message);
    }
  }, []);

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-semibold mb-4">Existing Cohorts</h2>
      {cohorts.length === 0 ? (
        <p className="text-brand-600 py-4">No cohorts yet. Create one above.</p>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left">ID</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Name</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Type</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Created</th>
              <th className="border border-brand-200 px-4 py-2 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {cohorts.map((c) => (
              <tr key={c.id} className="hover:bg-brand-50">
                <td className="border border-brand-200 px-4 py-2 font-mono text-sm">{c.id}</td>
                <td className="border border-brand-200 px-4 py-2">{c.name}</td>
                <td className="border border-brand-200 px-4 py-2">
                  <span
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      c.type === 'Day'
                        ? 'bg-brand-100 text-brand-900'
                        : c.type === 'Evening'
                        ? 'bg-brand-200 text-brand-900'
                        : 'bg-brand-300 text-brand-900'
                    }`}
                  >
                    {c.type}
                  </span>
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm text-brand-500">
                  {c.createdAt}
                </td>
                <td className="border border-brand-200 px-4 py-2">
                  <button
                    onClick={() => onSelect(c.id)}
                    className={`bg-brand-900 text-white px-4 py-1.5 rounded hover:bg-brand-800 text-sm transition ${
                      selectedId === c.id ? 'opacity-50' : ''
                    }`}
                    disabled={selectedId === c.id}
                  >
                    {selectedId === c.id ? 'Selected' : 'Select'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
