import { useState } from 'react';
import { CohortForm } from './CohortForm';
import { CohortList } from './CohortList';
import { ProgressTracker } from './ProgressTracker';
import { SavedPositions } from './SavedPositions';
import { AssignmentManager } from '../assignment/AssignmentManager';
import { ScheduleManager } from '../schedule/ScheduleManager';
import { Reminders } from '../reminders/Reminders';
import { PaceEstimator } from '../pace/PaceEstimator';
import { DeckManager } from '../deck/DeckManager';

export function CohortRegistry() {
  const [selectedCohortId, setSelectedCohortId] = useState<string | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [totalSlides, setTotalSlides] = useState(0);

  const handleSelectCohort = (cohortId: string) => {
    setSelectedCohortId(cohortId);
    setSelectedDeckId(null);
    setTotalSlides(0);
  };

  const onCreate = (cohortId: string) => {
    setSelectedCohortId(cohortId);
  };

  const handleSelectDeck = (deckId: string, deckTotalSlides: number) => {
    setSelectedDeckId(deckId);
    setTotalSlides(deckTotalSlides);
  };

  return (
    <div className="min-h-screen bg-brand-50 text-brand-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Cohort Registry</h1>
        <p className="text-brand-600 mb-8">
          Manage your teaching cohorts. Select a cohort, then choose a deck to present.
        </p>

        <CohortForm onCreate={onCreate} />
        <CohortList onSelect={handleSelectCohort} selectedId={selectedCohortId} />

        {selectedCohortId && (
          <>
            <DeckManager
              cohortId={selectedCohortId}
              onSelectDeck={handleSelectDeck}
            />

            {selectedDeckId && (
              <>
                <ProgressTracker
                  cohortId={selectedCohortId}
                  deckId={selectedDeckId}
                  totalSlides={totalSlides}
                />
                <SavedPositions
                  cohortId={selectedCohortId}
                  onResume={(deckId, slideNumber) => {
                    setSelectedDeckId(deckId);
                    // Don't overwrite totalSlides with the resume slide number.
                    // The deck's real totalSlides comes from DeckManager selection.
                    setTotalSlides(0);
                  }}
                />
                <AssignmentManager cohortId={selectedCohortId} />
                <ScheduleManager cohortId={selectedCohortId} />
                <Reminders cohortId={selectedCohortId} />
                <PaceEstimator
                  cohortId={selectedCohortId}
                  deckId={selectedDeckId}
                  totalSlides={totalSlides}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
