import { useState, useEffect, useRef, useCallback } from 'react';
import type { ElectronAPI } from '../types/electron-api';
import { AssignmentManager } from './AssignmentManager';
import { ScheduleManager } from './ScheduleManager';
import { Reminders } from './Reminders';

interface Cohort {
  id: string;
  name: string;
  type: string;
  created_at: string;
  updated_at: string;
}

interface Progress {
  id: string;
  cohort_id: string;
  deck_id: string;
  slide_number: number;
  updated_at: string;
}

export function CohortRegistry() {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [selectedCohort, setSelectedCohort] = useState<Cohort | null>(null);
  const [deckId, setDeckId] = useState('');
  const [currentSlide, setCurrentSlide] = useState(0);
  const [totalSlides, setTotalSlides] = useState(0);
  const [savedProgress, setSavedProgress] = useState<Progress | null>(null);
  const [savedPositions, setSavedPositions] = useState<Progress[]>([]);
  const [isAutoTracking, setIsAutoTracking] = useState(false);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<'Day' | 'Evening' | 'Weekend'>('Day');
  const [message, setMessage] = useState('');

  const electronAPI = window.electronAPI as unknown as ElectronAPI;

  // Track whether auto-tracking is active for the selected cohort+deck
  const isTrackingRef = useRef(false);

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
      setDeckId('');
      setCurrentSlide(0);
      setTotalSlides(0);
      setSavedProgress(null);
      setSavedPositions([]);
      setIsAutoTracking(false);
      isTrackingRef.current = false;
      await loadSavedPositions();
      setMessage(`Selected: ${cohort?.name}`);
    } catch (err) {
      setMessage('Error selecting cohort: ' + (err as Error).message);
    }
  };

  const loadSavedProgress = useCallback(async () => {
    if (!selectedCohort || !deckId) return;
    try {
      const data = await electronAPI.getProgress(selectedCohort.id, deckId);
      const progress = data as Progress | null;
      setSavedProgress(progress);
      if (progress) {
        setCurrentSlide(progress.slide_number);
        setMessage(
          `Resumed at slide ${progress.slide_number} (saved ${progress.updated_at})`
        );
      }
    } catch (err) {
      setMessage('Error loading saved progress: ' + (err as Error).message);
    }
  }, [selectedCohort, deckId, electronAPI]);

  const loadSavedPositions = useCallback(async () => {
    if (!selectedCohort) return;
    try {
      const data = await electronAPI.listProgressForCohort(selectedCohort.id);
      setSavedPositions(data as Progress[]);
    } catch (err) {
      setMessage('Error loading saved positions: ' + (err as Error).message);
    }
  }, [selectedCohort, electronAPI]);

  const recordStoppingPoint = useCallback(
    async (slide: number) => {
      if (!selectedCohort || !deckId) return;
      try {
        await electronAPI.recordProgress(selectedCohort.id, deckId, slide);
        setMessage(`Auto-saved: ${selectedCohort.name} at slide ${slide}`);
      } catch (err) {
        setMessage('Error auto-saving stopping point: ' + (err as Error).message);
      }
    },
    [selectedCohort, deckId, electronAPI]
  );

  const resumePosition = async (deck: string, slide: number) => {
    if (!selectedCohort) return;
    setDeckId(deck);
    setCurrentSlide(slide);
    setTotalSlides(0);
    setIsAutoTracking(false);
    isTrackingRef.current = false;
    await loadSavedProgress();
    setMessage(
      `Resumed ${selectedCohort.name} at slide ${slide} in deck "${deck}"`
    );
  };

  const startTracking = async () => {
    if (!selectedCohort || !deckId) {
      setMessage('Please select a cohort and enter a deck ID.');
      return;
    }
    if (isTrackingRef.current) {
      setMessage('Already tracking this deck.');
      return;
    }

    isTrackingRef.current = true;
    setIsAutoTracking(true);
    await loadSavedProgress();
    setMessage(
      `Auto-tracking started for ${selectedCohort.name} — slide changes are now saved automatically`
    );
  };

  const stopTracking = () => {
    isTrackingRef.current = false;
    setIsAutoTracking(false);
    setMessage('Auto-tracking stopped.');
  };

  const goToSlide = async (slide: number) => {
    if (slide < 0) return;
    if (totalSlides > 0 && slide > totalSlides) return;

    setCurrentSlide(slide);

    // Auto-record the stopping point after a short delay
    // (debounced by React batching — each slide change saves)
    if (isTrackingRef.current) {
      await recordStoppingPoint(slide);
    }
  };

  const prevSlide = () => goToSlide(currentSlide - 1);
  const nextSlide = () => goToSlide(currentSlide + 1);

  // Keyboard listeners for slide navigation
  useEffect(() => {
    if (!isTrackingRef.current) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Left, Up, PageUp = previous slide
      if (
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowUp' ||
        event.key === 'PageUp'
      ) {
        event.preventDefault();
        prevSlide();
        return;
      }

      // Right, Down, Space, PageDown = next slide
      if (
        event.key === 'ArrowRight' ||
        event.key === 'ArrowDown' ||
        event.key === ' ' ||
        event.key === 'PageDown'
      ) {
        event.preventDefault();
        nextSlide();
        return;
      }

      // Home = first slide
      if (event.key === 'Home') {
        event.preventDefault();
        goToSlide(0);
        return;
      }

      // End = last slide (if totalSlides is known)
      if (event.key === 'End' && totalSlides > 0) {
        event.preventDefault();
        goToSlide(totalSlides - 1);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTrackingRef.current, currentSlide, totalSlides, prevSlide, nextSlide, goToSlide]);

  // Auto-save on window close (beforeunload)
  useEffect(() => {
    const handleBeforeUnload = async () => {
      if (isTrackingRef.current && selectedCohort && deckId && currentSlide > 0) {
        await recordStoppingPoint(currentSlide);
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isTrackingRef.current, selectedCohort, deckId, currentSlide, recordStoppingPoint]);

  return (
    <div className="min-h-screen bg-brand-50 text-brand-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Cohort Registry</h1>
        <p className="text-brand-600 mb-8">
          Manage your teaching cohorts. Select one and the app will auto-track where each cohort stops.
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

        {/* Automatic stop tracking section */}
        {selectedCohort && (
          <div className="bg-white p-6 rounded-lg shadow">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold">Stop Tracking — {selectedCohort.name}</h2>
              {isAutoTracking ? (
                <span className="px-2 py-1 rounded-full bg-brand-500 text-white text-xs font-bold">
                  LIVE — Auto-saving
                </span>
              ) : (
                <span className="px-2 py-1 rounded-full bg-brand-400 text-white text-xs font-bold">
                  Idle
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Tracking controls */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Deck ID</label>
                  <input
                    type="text"
                    className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                    value={deckId}
                    onChange={(e) => setDeckId(e.target.value)}
                    placeholder="e.g., deck-java-101"
                    disabled={isAutoTracking}
                  />
                </div>

                <div className="flex items-center gap-4">
                  <button
                    onClick={startTracking}
                    disabled={isAutoTracking || !deckId || !selectedCohort}
                    className="bg-brand-900 text-white px-6 py-2 rounded hover:bg-brand-800 disabled:opacity-50 transition"
                  >
                    Start Auto-Tracking
                  </button>
                  <button
                    onClick={stopTracking}
                    disabled={!isAutoTracking}
                    className="bg-brand-600 text-white px-6 py-2 rounded hover:bg-brand-700 disabled:opacity-50 transition"
                  >
                    Stop Tracking
                  </button>
                </div>

                <div className="p-4 bg-brand-50 rounded-lg border border-brand-200">
                  <p className="text-xs text-brand-500 uppercase mb-2">Keyboard Controls</p>
                  <ul className="text-sm text-brand-900 space-y-1">
                    <li>← ↑ PageUp: Previous slide</li>
                    <li>→ ↓ Space PageDown: Next slide</li>
                    <li>Home: First slide</li>
                    <li>End: Last slide</li>
                  </ul>
                  <p className="mt-2 text-xs text-brand-500">
                    Every slide change is saved automatically.
                  </p>
                </div>
              </div>

              {/* Slide navigator */}
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-brand-900 rounded-lg text-white">
                  <div>
                    <p className="text-xs text-brand-400 uppercase">Current Slide</p>
                    <p className="text-3xl font-bold">{currentSlide}</p>
                  </div>
                  <div className="text-right">
                    {totalSlides > 0 ? (
                      <p className="text-xs text-brand-400 uppercase mb-1">of {totalSlides}</p>
                    ) : null}
                    <p className="text-xs text-brand-400 uppercase">
                      {isAutoTracking ? 'Auto-saving on change' : 'Tracking not started'}
                    </p>
                  </div>
                </div>

                {/* Visual indicator: saved vs current position */}
                {savedProgress && isAutoTracking && (
                  <div
                    className={`p-3 rounded-lg text-sm font-medium ${
                      currentSlide === savedProgress.slide_number
                        ? 'bg-brand-100 text-brand-900 border border-brand-200'
                        : currentSlide > savedProgress.slide_number
                        ? 'bg-brand-50 text-brand-900 border border-brand-300'
                        : 'bg-brand-100 text-brand-900 border border-brand-200'
                    }`}
                  >
                    {currentSlide === savedProgress.slide_number ? (
                      <>
                        <span className="text-xs text-brand-600 uppercase block mb-1">At Saved Position</span>
                        Slide {currentSlide} — you're right where {selectedCohort?.name} left off.
                      </>
                    ) : currentSlide > savedProgress.slide_number ? (
                      <>
                        <span className="text-xs text-brand-600 uppercase block mb-1">Ahead of Saved Position</span>
                        Slide {currentSlide} — {currentSlide - savedProgress.slide_number} slide(s) past where {selectedCohort?.name} stopped.
                      </>
                    ) : (
                      <>
                        <span className="text-xs text-brand-600 uppercase block mb-1">Behind Saved Position</span>
                        Slide {currentSlide} — {savedProgress.slide_number - currentSlide} slide(s) before where {selectedCohort?.name} stopped.
                      </>
                    )}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={prevSlide}
                    disabled={!isAutoTracking || currentSlide <= 0}
                    className="flex-1 bg-brand-600 text-white py-3 rounded hover:bg-brand-700 disabled:opacity-50 transition"
                  >
                    ← Previous
                  </button>
                  <button
                    onClick={nextSlide}
                    disabled={!isAutoTracking || (totalSlides > 0 && currentSlide >= totalSlides)}
                    className="flex-1 bg-brand-600 text-white py-3 rounded hover:bg-brand-700 disabled:opacity-50 transition"
                  >
                    Next →
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">Total Slides (optional)</label>
                  <input
                    type="number"
                    min="0"
                    className="w-full border border-brand-300 rounded px-3 py-2 focus:border-brand-500 focus:outline-none"
                    value={totalSlides}
                    onChange={(e) => setTotalSlides(parseInt(e.target.value) || 0)}
                    disabled={isAutoTracking}
                  />
                </div>

                {/* Saved stopping point */}
                {savedProgress && (
                  <div className="mt-6 p-4 bg-brand-50 border border-brand-200 rounded-lg">
                    <h3 className="text-sm font-semibold text-brand-900 mb-2">
                      Previously Saved Stopping Point
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <p className="text-xs text-brand-500 uppercase">Deck</p>
                        <p className="text-brand-900 font-mono text-sm">{savedProgress.deck_id}</p>
                      </div>
                      <div>
                        <p className="text-xs text-brand-500 uppercase">Slide</p>
                        <p className="text-brand-900 text-xl font-bold">{savedProgress.slide_number}</p>
                      </div>
                      <div>
                        <p className="text-xs text-brand-500 uppercase">Saved At</p>
                        <p className="text-brand-500 text-sm">{savedProgress.updated_at}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Your Saved Positions — one-click resume */}
        {selectedCohort && savedPositions.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow mt-8">
            <h2 className="text-xl font-semibold mb-4">
              Your Saved Stopping Points — {selectedCohort.name}
            </h2>
            <p className="text-brand-600 mb-4">
              Click Resume to open a deck at where this cohort last stopped.
            </p>
            <table className="w-full border-collapse border border-brand-200">
              <thead>
                <tr className="bg-brand-50 text-brand-600">
                  <th className="border border-brand-200 px-4 py-2 text-left">Deck</th>
                  <th className="border border-brand-200 px-4 py-2 text-left">Slide</th>
                  <th className="border border-brand-200 px-4 py-2 text-left">Saved At</th>
                  <th className="border border-brand-200 px-4 py-2 text-left">Action</th>
                </tr>
              </thead>
              <tbody>
                {savedPositions.map((p) => (
                  <tr key={p.id} className="hover:bg-brand-50">
                    <td className="border border-brand-200 px-4 py-2 font-mono text-sm">
                      {p.deck_id}
                    </td>
                    <td className="border border-brand-200 px-4 py-2">
                      <span className="text-brand-900 font-bold">{p.slide_number}</span>
                    </td>
                    <td className="border border-brand-200 px-4 py-2 text-sm text-brand-500">
                      {p.updated_at}
                    </td>
                    <td className="border border-brand-200 px-4 py-2">
                      <button
                        onClick={() => resumePosition(p.deck_id, p.slide_number)}
                        className="bg-brand-900 text-white px-4 py-1.5 rounded hover:bg-brand-800 text-sm transition"
                      >
                        Resume
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Assignment Manager — Feature #4 */}
        {selectedCohort && (
          <div className="bg-white p-6 rounded-lg shadow mt-8">
            <AssignmentManager cohortId={selectedCohort.id} />
          </div>
        )}

        {/* Schedule Manager — Feature #4 */}
        {selectedCohort && (
          <div className="bg-white p-6 rounded-lg shadow mt-8">
            <ScheduleManager cohortId={selectedCohort.id} />
          </div>
        )}

        {/* Reminders — Feature #4 */}
        {selectedCohort && (
          <div className="bg-white p-6 rounded-lg shadow mt-8">
            <Reminders cohortId={selectedCohort.id} />
          </div>
        )}

        {message && (
          <p className="mt-4 text-brand-600 text-sm">{message}</p>
        )}
      </div>
    </div>
  );
}
