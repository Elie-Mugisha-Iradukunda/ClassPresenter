import { useState, useEffect, useCallback } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckManager } from '../deck/DeckManager';
import { ProgressTracker } from '../cohort/ProgressTracker';
import { SavedPositions } from '../cohort/SavedPositions';
import { AssignmentManager } from '../assignment/AssignmentManager';
import { ScheduleManager } from '../schedule/ScheduleManager';
import { Reminders } from '../reminders/Reminders';
import { PaceEstimator } from '../pace/PaceEstimator';

const cohortRepo = new CohortRepositoryIpc();

interface CohortTabProps {
  cohortId: string;
  onClose: () => void;
  onPresent: (deckId: string) => void;
}

export function CohortTab({ cohortId, onClose, onPresent }: CohortTabProps) {
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [totalSlides, setTotalSlides] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadCohort();
  }, [cohortId]);

  const loadCohort = useCallback(async () => {
    try {
      setLoading(true);
      const c = await cohortRepo.get(cohortId);
      if (c) {
        setCohort(c);
      } else {
        setError('Cohort not found');
      }
    } catch (err) {
      setError('Error loading cohort: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  const handleSelectDeck = useCallback((deckId: string, deckTotalSlides: number) => {
    setSelectedDeckId(deckId);
    setTotalSlides(deckTotalSlides);
  }, []);

  const handlePresentDeck = useCallback((deckId: string) => {
    onPresent(deckId);
  }, [onPresent]);

  const handleResume = useCallback((deckId: string, slideNumber: number) => {
    setSelectedDeckId(deckId);
    setTotalSlides(0);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-brand-600">
        Loading cohort...
      </div>
    );
  }

  if (error || !cohort) {
    return (
      <div className="min-h-screen bg-brand-50 flex flex-col items-center justify-center p-8">
        <div className="bg-white p-8 rounded-xl shadow border border-brand-200 text-center">
          <h2 className="text-xl font-semibold text-brand-900 mb-2">{error || 'Cohort not found'}</h2>
          <button
            onClick={onClose}
            className="bg-brand-900 text-white px-4 py-2 rounded hover:bg-brand-800 transition mt-4"
          >
            Close Tab
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-50 p-4">
      <div className="max-w-6xl mx-auto">
        {/* Tab header */}
        <div className="flex items-center justify-between mb-6 bg-white p-4 rounded-xl shadow border border-brand-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-brand-900 flex items-center justify-center text-brand-50 font-semibold">
              {cohort.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-bold text-brand-900">{cohort.name}</h2>
              <p className="text-xs text-brand-500 uppercase tracking-wider">
                {cohort.type} cohort
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="text-brand-600 hover:text-brand-900 hover:underline text-sm font-medium"
            >
              Close this cohort tab
            </button>
          </div>
        </div>

        {!selectedDeckId ? (
          <div className="bg-white p-6 rounded-xl shadow border border-brand-200">
            <h3 className="text-lg font-semibold text-brand-900 mb-4">Course Materials</h3>
            <DeckManager
              cohortId={cohortId}
              onPresent={handlePresentDeck}
            />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <DeckManager
                  cohortId={cohortId}
                  onPresent={handlePresentDeck}
                />
                <ProgressTracker
                  cohortId={cohortId}
                  deckId={selectedDeckId}
                />
                <SavedPositions
                  cohortId={cohortId}
                  onResume={handleResume}
                />
              </div>
              <div className="space-y-6">
                <AssignmentManager cohortId={cohortId} />
                <ScheduleManager cohortId={cohortId} />
                <Reminders cohortId={cohortId} />
                <PaceEstimator
                  cohortId={cohortId}
                  deckId={selectedDeckId}
                  totalSlides={totalSlides}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
