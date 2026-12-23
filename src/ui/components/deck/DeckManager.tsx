import { useState, useEffect, useCallback } from 'react';
import type { Deck } from '../../../domain/decks/deck.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

const deckRepo = new DeckRepositoryIpc();

interface DeckManagerProps {
  cohortId: string;
  onSelectDeck: (deckId: string, totalSlides: number) => void;
}

export function DeckManager({ cohortId, onSelectDeck }: DeckManagerProps) {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadDecks();
  }, [cohortId, deckRepo]);

  const loadDecks = useCallback(async () => {
    try {
      const cohortDecks = await deckRepo.listByCohort(cohortId);
      setDecks(cohortDecks);
    } catch (err) {
      setMessage('Error loading decks: ' + (err as Error).message);
    }
  }, [cohortId, deckRepo]);

  const addDeck = async () => {
    const name = window.prompt('Deck name:', '');
    if (!name) return;
    const totalSlidesInput = window.prompt('Total slides:', '');
    if (!totalSlidesInput) return;
    const totalSlides = parseInt(totalSlidesInput, 10);
    if (!totalSlides || totalSlides < 1) {
      setMessage('Please enter a valid number of slides.');
      return;
    }
    try {
      const deckId = `deck-${Date.now()}`;
      await deckRepo.create({
        id: deckId,
        cohortId,
        name,
        totalSlides,
      });
      setMessage(`Created deck "${name}"`);
      await loadDecks();
    } catch (err) {
      setMessage('Error creating deck: ' + (err as Error).message);
    }
  };

  const selectDeck = (deckId: string, totalSlides: number) => {
    onSelectDeck(deckId, totalSlides);
    setMessage(`Selected deck: ${decks.find((d) => d.id === deckId)?.name}`);
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Course Materials (Decks)</h2>
          <p className="text-sm text-brand-600">
            Select a deck to start presenting and tracking
          </p>
        </div>
        <button
          onClick={addDeck}
          className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm"
        >
          + Add Deck
        </button>
      </div>

      {decks.length === 0 ? (
        <div className="text-center py-8 text-brand-600">
          <p>No decks for this cohort yet.</p>
          <p className="text-xs text-brand-400 mt-2">
            Click "+ Add Deck" to add course materials.
          </p>
        </div>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Deck Name</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Total Slides</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Action</th>
            </tr>
          </thead>
          <tbody>
            {decks.map((d) => (
              <tr key={d.id} className="hover:bg-brand-50">
                <td className="border border-brand-200 px-4 py-2 font-medium text-brand-900">
                  {d.name}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm text-brand-500 font-mono">
                  {d.totalSlides}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-left">
                  <button
                    onClick={() => selectDeck(d.id, d.totalSlides)}
                    className="bg-brand-900 text-white px-4 py-1.5 rounded hover:bg-brand-800 text-sm transition"
                  >
                    Start Presenting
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
