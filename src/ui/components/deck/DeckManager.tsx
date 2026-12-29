import { useState, useEffect, useCallback } from 'react';
import type { Deck } from '../../../domain/decks/deck.entity';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';

const deckRepo = new DeckRepositoryIpc();

interface DeckManagerProps {
  cohortId: string;
  selectedDeckId?: string | null;
  onSelectDeck?: (deckId: string, totalSlides: number) => void;
  onPresent: (deckId: string) => void;
  onDeckAdded?: (deck: Deck) => void;
}

export function DeckManager({
  cohortId,
  selectedDeckId,
  onSelectDeck,
  onPresent,
  onDeckAdded,
}: DeckManagerProps) {
  const [decks, setDecks] = useState<Deck[]>([]);
  const [message, setMessage] = useState('');
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    loadDecks();
  }, [cohortId, deckRepo]);

  const loadDecks = useCallback(async () => {
    try {
      const cohortDecks = await deckRepo.listByCohort(cohortId);
      setDecks(cohortDecks);
      if (cohortDecks.length > 0 && !selectedDeckId && onSelectDeck) {
        onSelectDeck(cohortDecks[0].id, cohortDecks[0].totalSlides);
      }
    } catch (err) {
      setMessage('Error loading course materials: ' + (err as Error).message);
    }
  }, [cohortId, selectedDeckId, onSelectDeck]);

  const importFile = async () => {
    setImporting(true);
    try {
      const result = await deckRepo.importFile(cohortId);
      if (result.cancelled) return;
      if (result.success && result.decks) {
        setMessage(`Imported ${result.decks.length} material(s)`);
        setDecks([...decks, ...result.decks]);
        result.decks.forEach((d) => onDeckAdded?.(d));
      } else {
        setMessage('No materials were imported.');
      }
    } catch (err) {
      setMessage('Error importing file: ' + (err as Error).message);
    } finally {
      setImporting(false);
    }
  };

  const presentDeck = (deckId: string) => {
    onPresent(deckId);
    setMessage(`Opening presentation: ${decks.find((d) => d.id === deckId)?.name}`);
  };

  const deleteDeck = async (deckId: string, deckName: string) => {
    if (!window.confirm(`Delete "${deckName}"? This cannot be undone.`)) return;
    try {
      const success = await deckRepo.delete(deckId);
      if (success) {
        setDecks(decks.filter((d) => d.id !== deckId));
        setMessage(`Deleted "${deckName}"`);
      } else {
        setMessage(`Failed to delete "${deckName}"`);
      }
    } catch (err) {
      setMessage(`Error deleting "${deckName}": ${(err as Error).message}`);
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-semibold text-brand-900">Course Materials</h2>
          <p className="text-sm text-brand-600">
            Upload PDF files for this cohort. Click Present to open in a presentation tab.
          </p>
        </div>
        <button
          onClick={importFile}
          disabled={importing}
          className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition text-sm disabled:opacity-50"
        >
          {importing ? 'Importing...' : '+ Import PDF'}
        </button>
      </div>

      {decks.length === 0 ? (
        <div className="text-center py-8 text-brand-600">
          <p>No course materials for this cohort yet.</p>
          <p className="text-xs text-brand-400 mt-2">
            Click "+ Import PDF" to add a PDF file.
          </p>
        </div>
      ) : (
        <table className="w-full border-collapse border border-brand-200">
          <thead>
            <tr className="bg-brand-50 text-brand-600">
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">File Name</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Pages</th>
              <th className="border border-brand-200 px-4 py-2 text-left text-sm">Action</th>
            </tr>
          </thead>
          <tbody>
            {decks.map((d) => {
              const isSelected = selectedDeckId === d.id;
              return (
              <tr key={d.id} className={isSelected ? 'bg-accent-100/50' : 'hover:bg-brand-50'}>
                <td className="border border-brand-200 px-4 py-2 font-medium text-brand-900">
                  {d.name}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-sm text-brand-500 font-mono">
                  {d.totalSlides > 0 ? d.totalSlides : '—'}
                </td>
                <td className="border border-brand-200 px-4 py-2 text-left">
                  <div className="flex gap-2">
                    {onSelectDeck && (
                      <button
                        onClick={() => onSelectDeck(d.id, d.totalSlides)}
                        className={`px-3 py-1.5 rounded text-sm transition ${
                          isSelected
                            ? 'bg-accent-600 text-white'
                            : 'bg-brand-100 text-brand-900 hover:bg-brand-200'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Track'}
                      </button>
                    )}
                    <button
                      onClick={() => presentDeck(d.id)}
                      className="flex-1 bg-brand-900 text-white px-3 py-1.5 rounded hover:bg-brand-800 text-sm transition"
                    >
                      Present
                    </button>
                    <button
                      onClick={() => deleteDeck(d.id, d.name)}
                      className="flex-1 bg-red-600 text-white px-3 py-1.5 rounded hover:bg-red-700 text-sm transition"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {message && <p className="mt-4 text-brand-600 text-sm">{message}</p>}
    </div>
  );
}
