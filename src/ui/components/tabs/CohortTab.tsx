import { useState, useEffect, useCallback } from 'react';
import type { Cohort, CohortType } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { DeckManager } from '../deck/DeckManager';
import { ProgressTracker } from '../cohort/ProgressTracker';
import { SavedPositions } from '../cohort/SavedPositions';
import { AssignmentManager } from '../assignment/AssignmentManager';
import { ScheduleManager } from '../schedule/ScheduleManager';
import { Reminders } from '../reminders/Reminders';
import { PaceEstimator } from '../pace/PaceEstimator';
import {
  CalendarIcon,
  ClipboardIcon,
  ClockIcon,
  EditIcon,
  FilePdfIcon,
  HomeIcon,
} from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();

type CohortSection = 'overview' | 'materials' | 'assignments' | 'schedule' | 'pace';

interface CohortTabProps {
  cohortId: string;
  onClose: () => void;
  onPresent: (deckId: string, cohortId: string) => void;
  onCohortUpdated?: (cohortId: string, cohortName: string) => void;
}

export function CohortTab({ cohortId, onClose, onPresent, onCohortUpdated }: CohortTabProps) {
  const [cohort, setCohort] = useState<Cohort | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | null>(null);
  const [totalSlides, setTotalSlides] = useState(0);
  const [section, setSection] = useState<CohortSection>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit cohort form state
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '',
    type: 'Day' as CohortType,
    scheduleDate: '',
    scheduleTime: '',
    room: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const loadCohort = useCallback(async () => {
    try {
      setLoading(true);
      const c = await cohortRepo.get(cohortId);
      if (c) {
        setCohort(c);
        setEditForm({
          name: c.name,
          type: c.type,
          scheduleDate: c.scheduleDate ?? '',
          scheduleTime: c.scheduleTime ?? '',
          room: c.room ?? '',
        });
      } else {
        setError('Cohort not found');
      }
    } catch (err) {
      setError('Error loading cohort: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [cohortId]);

  useEffect(() => {
    setSelectedDeckId(null);
    setTotalSlides(0);
    setSection('overview');
    setIsEditing(false);
    void loadCohort();
  }, [cohortId, loadCohort]);

  const handleSaveCohort = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm.name.trim()) {
      setEditError('Cohort name is required.');
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      const updated = await cohortRepo.update(cohortId, {
        name: editForm.name.trim(),
        type: editForm.type,
        scheduleDate: editForm.scheduleDate.trim() || undefined,
        scheduleTime: editForm.scheduleTime.trim() || undefined,
        room: editForm.room.trim() || undefined,
      });
      if (updated) {
        setCohort(updated);
        onCohortUpdated?.(cohortId, updated.name);
        setIsEditing(false);
      }
    } catch (err) {
      setEditError((err as Error).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSelectDeck = useCallback((deckId: string, deckTotalSlides: number) => {
    setSelectedDeckId(deckId);
    setTotalSlides(deckTotalSlides);
  }, []);

  const handlePresentDeck = useCallback(
    (deckId: string) => {
      onPresent(deckId, cohortId);
    },
    [onPresent, cohortId]
  );

  const handleResume = useCallback(
    async (deckId: string, _slideNumber: number) => {
      const deck = await deckRepo.get(deckId);
      setSelectedDeckId(deckId);
      setTotalSlides(deck?.totalSlides ?? 0);
      onPresent(deckId, cohortId);
    },
    [onPresent, cohortId]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        Loading cohort…
      </div>
    );
  }

  if (error || !cohort) {
    return (
      <div className="flex-1 bg-[#f3f6fa] flex flex-col items-center justify-center p-8">
        <div className="bg-white p-8 rounded-xl border border-[#d8e0ea] text-center">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">{error || 'Cohort not found'}</h2>
          <button
            type="button"
            onClick={onClose}
            className="bg-[#0f172a] text-white px-4 py-2 rounded-lg hover:bg-[#1e293b] transition text-sm mt-3"
          >
            Close Tab
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: CohortSection; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <HomeIcon className="w-3.5 h-3.5" /> },
    { id: 'materials', label: 'Materials', icon: <FilePdfIcon className="w-3.5 h-3.5" /> },
    { id: 'assignments', label: 'Assignments', icon: <ClipboardIcon className="w-3.5 h-3.5" /> },
    { id: 'schedule', label: 'Schedule', icon: <CalendarIcon className="w-3.5 h-3.5" /> },
    { id: 'pace', label: 'Pace', icon: <ClockIcon className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#f3f6fa]">
      {/* WPS-style white ribbon header merged below active tab */}
      <div className="bg-white border-b border-[#d0d9e4] px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#0f172a] flex items-center justify-center text-white text-sm font-semibold shrink-0">
            {cohort.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900 truncate">{cohort.name}</h2>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 shrink-0">
                {cohort.type}
              </span>
              {cohort.room && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-50 text-accent-700 shrink-0">
                  Room {cohort.room}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {cohort.scheduleDate ? cohort.scheduleDate : 'No session label'}
              {cohort.scheduleTime ? ` · ${cohort.scheduleTime}` : ''}
            </p>
          </div>
        </div>

        {/* Sub-navigation pills */}
        <div className="flex items-center gap-1 bg-[#f1f5f9] p-1 rounded-lg">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                section === item.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsEditing((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#d0d9e4] bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium transition"
        >
          <EditIcon className="w-3.5 h-3.5" />
          {isEditing ? 'Close Edit' : 'Edit Cohort'}
        </button>
      </div>

      {/* Content pane */}
      <div className="flex-1 overflow-y-auto p-5">
        <div className="max-w-6xl mx-auto space-y-5 pb-6">
          {/* Collapsible Edit Cohort Form */}
          {isEditing && (
            <form
              onSubmit={(e) => void handleSaveCohort(e)}
              className="bg-white rounded-xl border border-accent-600/40 p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-slate-900">Edit Cohort Details</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Cohort Name *</label>
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Session Type</label>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value as CohortType })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  >
                    <option value="Day">Day</option>
                    <option value="Evening">Evening</option>
                    <option value="Weekend">Weekend</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Start Time</label>
                  <input
                    type="time"
                    value={editForm.scheduleTime}
                    onChange={(e) => setEditForm({ ...editForm, scheduleTime: e.target.value })}
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Room</label>
                  <input
                    type="text"
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    placeholder="e.g., Hall A"
                    className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
              </div>
              {editError && <p className="text-xs text-red-600">{editError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-[#0f172a] text-white px-4 py-1.5 rounded-md text-xs font-medium hover:bg-[#1e293b] disabled:opacity-50"
                >
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="bg-slate-200 text-slate-700 px-4 py-1.5 rounded-md text-xs font-medium hover:bg-slate-300"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {section === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 space-y-5">
                <DeckManager
                  cohortId={cohortId}
                  selectedDeckId={selectedDeckId}
                  onSelectDeck={handleSelectDeck}
                  onPresent={handlePresentDeck}
                  onDeckAdded={(deck) => {
                    if (!selectedDeckId) {
                      setSelectedDeckId(deck.id);
                      setTotalSlides(deck.totalSlides);
                    }
                  }}
                />
                <SavedPositions cohortId={cohortId} onResume={handleResume} />
              </div>
              <div className="space-y-5">
                <Reminders cohortId={cohortId} />
                {selectedDeckId && (
                  <PaceEstimator
                    cohortId={cohortId}
                    deckId={selectedDeckId}
                    totalSlides={totalSlides}
                  />
                )}
              </div>
            </div>
          )}

          {section === 'materials' && (
            <div className="space-y-5">
              <DeckManager
                cohortId={cohortId}
                selectedDeckId={selectedDeckId}
                onSelectDeck={handleSelectDeck}
                onPresent={handlePresentDeck}
                onDeckAdded={(deck) => {
                  if (!selectedDeckId) {
                    setSelectedDeckId(deck.id);
                    setTotalSlides(deck.totalSlides);
                  }
                }}
              />
              {selectedDeckId && (
                <ProgressTracker cohortId={cohortId} deckId={selectedDeckId} />
              )}
            </div>
          )}

          {section === 'assignments' && <AssignmentManager cohortId={cohortId} />}

          {section === 'schedule' && <ScheduleManager cohortId={cohortId} />}

          {section === 'pace' && (
            <div className="space-y-5">
              <DeckManager
                cohortId={cohortId}
                selectedDeckId={selectedDeckId}
                onSelectDeck={handleSelectDeck}
                onPresent={handlePresentDeck}
              />
              {selectedDeckId && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <PaceEstimator
                    cohortId={cohortId}
                    deckId={selectedDeckId}
                    totalSlides={totalSlides}
                  />
                  <ProgressTracker cohortId={cohortId} deckId={selectedDeckId} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
