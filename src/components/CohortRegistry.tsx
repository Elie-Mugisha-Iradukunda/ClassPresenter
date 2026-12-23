import { useState, useEffect } from 'react';
import type { ElectronAPI } from '../types/electron-api';

interface Cohort {
  id: string;
  name: string;
  type: string;
  created_at: string;
  updated_at: string;
}

export function CohortRegistry() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selectedCohort, setSelectedCohort] = useState<Cohort | null>(null);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'Day' | 'Evening' | 'Weekend'>('Day');
  const [message, setMessage] = useState('');

  const electronAPI = window.electronAPI as unknown as ElectronAPI;

  useEffect(() => {
    loadCohorts();
  }, []);

  const loadCohorts = async () => {
    try {
      const data = await electronAPI.listCohorts();
      setCohorts(data as Cohort[]);
    } catch (err) {
      setMessage('Error loading cohorts: ' + (err as Error).message);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newId || !newName) {
      setMessage('Please enter both ID and name.');
      return;
    }
    try {
      await electronAPI.createCohort(newId, newName, newType);
      setMessage(`Created cohort "${newName}"`);
      setNewId('');
      setNewName('');
      await loadCohorts();
    } catch (err) {
      setMessage('Error creating cohort: ' + (err as Error).message);
    }
  };

  const handleSelect = async (cohortId: string) => {
    try {
      const cohort = await electronAPI.getCohort(cohortId);
      setSelectedCohort(cohort as Cohort | null);
      setMessage(`Selected: ${cohort?.name}`);
    } catch (err) {
      setMessage('Error selecting cohort: ' + (err as Error).message);
    }
  };

  return (
    <div className="min-h-screen bg-brand-50 text-brand-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Cohort Registry</h1>
        <p className="text-brand-600 mb-8">
          Manage your teaching cohorts. Select one to see where it stopped and resume.
        </p>

        {/* Create cohort form */}
        <div className="bg-white p-6 rounded-lg shadow mb-8">
          <h2 className="text-xl font-semibold mb-4">Add New Cohort</h2>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div>
                <label className="block text-sm font-medium mb-1">Cohort ID</label>
                <input
                  type="text"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="e.g., day-2026"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Name</label>
                <input
                  type="text"
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Day Cohort"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Type</label>
                <select
                  className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as any)}
                >
                  <option value="Day">Day</option>
                  <option value="Evening">Evening</option>
                  <option value="Weekend">Weekend</option>
                </select>
              </div>
              <button
                type="submit"
                className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 transition"
              >
                Create Cohort
              </button>
            </div>
          </form>
        </div>

        {/* Cohort list */}
        <div className="bg-white p-6 rounded-lg shadow">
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
                      {c.created_at}
                    </td>
                    <td className="border border-brand-200 px-4 py-2">
                      <button
                        onClick={() => handleSelect(c.id)}
                        className="bg-brand-900 text-white px-4 py-1.5 rounded hover:bg-brand-800 text-sm transition"
                      >
                        Select
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Selection result */}
        {selectedCohort && (
          <div className="mt-8 bg-brand-900 text-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-2">Selected Cohort</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-brand-400 text-xs uppercase tracking-wider">Name</p>
                <p className="text-brand-200">{selectedCohort.name}</p>
              </div>
              <div>
                <p className="text-brand-400 text-xs uppercase tracking-wider">Type</p>
                <p className="text-brand-200">{selectedCohort.type}</p>
              </div>
              <div>
                <p className="text-brand-400 text-xs uppercase tracking-wider">ID</p>
                <p className="text-brand-200 font-mono text-sm">{selectedCohort.id}</p>
              </div>
            </div>
            <p className="mt-4 text-brand-400 text-sm">
              Next: record where this cohort stopped in its deck (Step 3.2).
            </p>
          </div>
        )}

        {message && (
          <p className="mt-4 text-brand-600 text-sm">{message}</p>
        )}
      </div>
    </div>
  );
}
