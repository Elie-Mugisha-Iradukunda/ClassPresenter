import { useState, useCallback } from 'react';
import type { CohortType } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

interface CohortFormProps {
  onCreate: (cohortId: string) => void;
}

export function CohortForm({ onCreate }: CohortFormProps) {
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<CohortType>('Day');
  const [newDeckSlides, setNewDeckSlides] = useState('');
  const [message, setMessage] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newId || !newName) {
      setMessage('Please enter both ID and name.');
      return;
    }
    try {
      await cohortRepo.create({ id: newId, name: newName, type: newType });
      // Automatically create a deck for this cohort (asked once per deck)
      const slides = parseInt(newDeckSlides, 10);
      if (slides && slides > 0) {
        await deckRepo.getOrCreate(newId, `${newName} Main Deck`, slides, newId);
      }
      setMessage(`Created cohort "${newName}"`);
      setNewId('');
      setNewName('');
      setNewDeckSlides('');
      onCreate(newId);
    } catch (err) {
      setMessage('Error creating cohort: ' + (err as Error).message);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-semibold mb-4">Add New Cohort</h2>
      <p className="text-sm text-brand-600 mb-4">
        Creating a cohort also sets up its teaching deck for tracking.
      </p>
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
              onChange={(e) => setNewType(e.target.value as CohortType)}
            >
              <option value="Day">Day</option>
              <option value="Evening">Evening</option>
              <option value="Weekend">Weekend</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Total Slides</label>
            <input
              type="number"
              min="1"
              className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
              value={newDeckSlides}
              onChange={(e) => setNewDeckSlides(e.target.value)}
              placeholder="e.g., 45"
            />
          </div>
          <button
            type="submit"
            className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 transition"
          >
            Create Cohort
          </button>
        </div>
      </form>
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
