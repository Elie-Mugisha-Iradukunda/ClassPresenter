import { useState } from 'react';
import { CohortForm } from './CohortForm';
import { CohortList } from './CohortList';
import { ProgressTracker } from './ProgressTracker';
import { SavedPositions } from './SavedPositions';
import { AssignmentManager } from '../assignment/AssignmentManager';
import { ScheduleManager } from '../schedule/ScheduleManager';
import { Reminders } from '../reminders/Reminders';
import { PaceEstimator } from '../pace/PaceEstimator';

export function CohortRegistry() {
  const [selectedCohortId, setSelectedCohortId] = useState<string | null>(null);
  const [deckId, setDeckId] = useState('');

  const handleSelect = (cohortId: string) => {
    setSelectedCohortId(cohortId);
    setDeckId('');
  };

  const onCreate = () => {
    // Cohort was created, list will refresh automatically
  };

  return (
    <div className="min-h-screen bg-brand-50 text-brand-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Cohort Registry</h1>
        <p className="text-brand-600 mb-8">
          Manage your teaching cohorts. Select one and the app will auto-track where each cohort stops.
        </p>

        <CohortForm onCreate={onCreate} />
        <CohortList onSelect={handleSelect} selectedId={selectedCohortId} />

        {selectedCohortId && (
          <>
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">Deck ID</label>
              <input
                type="text"
                className="w-full md:w-80 border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                value={deckId}
                onChange={(e) => setDeckId(e.target.value)}
                placeholder="e.g., deck-java-101"
              />
            </div>

            <ProgressTracker cohortId={selectedCohortId} deckId={deckId} />
            <SavedPositions
              cohortId={selectedCohortId}
              onResume={(deck, slide) => {
                setDeckId(deck);
              }}
            />
            <AssignmentManager cohortId={selectedCohortId} />
            <ScheduleManager cohortId={selectedCohortId} />
            <Reminders cohortId={selectedCohortId} />
            <PaceEstimator cohortId={selectedCohortId} />
          </>
        )}
      </div>
    </div>
  );
}
