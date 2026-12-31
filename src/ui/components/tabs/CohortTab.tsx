import { useState, useEffect, useCallback } from 'react';
import type { Cohort, CohortType } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { useT } from '../../../i18n/LanguageProvider';
import type { TranslationKey } from '../../../i18n';
import { DeckManager } from '../deck/DeckManager';
import { MaterialsOverview } from '../cohort/MaterialsOverview';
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

type CohortSection = 'overview' | 'materials' | 'assignments' | 'schedule' | 'pace';

interface CohortTabProps {
  cohortId: string;
  onClose: () => void;
  onPresent: (deckId: string, cohortId: string) => void;
  onCohortUpdated?: (cohortId: string, cohortName: string) => void;
}

export function CohortTab({ cohortId, onClose, onPresent, onCohortUpdated }: CohortTabProps) {
  const { t } = useT();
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
        setError(t('cohort.notFound'));
      }
    } catch (err) {
      setError(t('cohort.errorLoad', { msg: (err as Error).message }));
    } finally {
      setLoading(false);
    }
  }, [cohortId, t]);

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
      setEditError(t('cohortForm.nameRequired'));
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

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-muted text-sm">
        {t('cohort.loading')}
      </div>
    );
  }

  if (error || !cohort) {
    return (
      <div className="flex-1 bg-canvas flex flex-col items-center justify-center p-8">
        <div className="bg-surface p-8 rounded-xl border border-line text-center">
          <h2 className="text-lg font-semibold text-fg mb-2">{error || t('cohort.notFound')}</h2>
          <button
            type="button"
            onClick={onClose}
            className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm mt-3"
          >
            {t('common.closeTab')}
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: CohortSection; labelKey: TranslationKey; icon: React.ReactNode }> = [
    { id: 'overview', labelKey: 'cohort.section.overview', icon: <HomeIcon className="w-3.5 h-3.5" /> },
    { id: 'materials', labelKey: 'cohort.section.materials', icon: <FilePdfIcon className="w-3.5 h-3.5" /> },
    { id: 'assignments', labelKey: 'cohort.section.assignments', icon: <ClipboardIcon className="w-3.5 h-3.5" /> },
    { id: 'schedule', labelKey: 'cohort.section.schedule', icon: <CalendarIcon className="w-3.5 h-3.5" /> },
    { id: 'pace', labelKey: 'cohort.section.pace', icon: <ClockIcon className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-canvas">
      {/* WPS-style white ribbon header merged below active tab */}
      <div className="bg-surface border-b border-line px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white text-sm font-semibold shrink-0">
            {cohort.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-fg truncate">{cohort.name}</h2>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface-3 text-muted shrink-0">
                {cohort.type}
              </span>
              {cohort.room && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-sky-soft text-sky shrink-0">
                  {t('common.room', { room: cohort.room })}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted">
              {cohort.scheduleDate ? cohort.scheduleDate : t('cohorts.noSessionLabel')}
              {cohort.scheduleTime ? ` · ${cohort.scheduleTime}` : ''}
            </p>
          </div>
        </div>

        {/* Sub-navigation pills */}
        <div className="flex items-center gap-1 bg-surface-3 p-1 rounded-lg">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition ${
                section === item.id
                  ? 'bg-surface text-fg shadow-xs'
                  : 'text-muted hover:text-fg'
              }`}
            >
              {item.icon}
              {t(item.labelKey)}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsEditing((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-line bg-surface text-fg-soft hover:bg-surface-2 text-xs font-medium transition"
        >
          <EditIcon className="w-3.5 h-3.5" />
          {isEditing ? t('cohort.closeEdit') : t('cohort.editToggle')}
        </button>
      </div>

      {/* Content pane */}
      <div className="flex-1 overflow-y-auto p-5">
        <div className="max-w-6xl mx-auto space-y-5 pb-6">
          {/* Collapsible Edit Cohort Form */}
          {isEditing && (
            <form
              onSubmit={(e) => void handleSaveCohort(e)}
              className="bg-surface rounded-xl border border-accent-600/40 p-5 space-y-4"
            >
              <h3 className="text-sm font-semibold text-fg">{t('cohort.editTitle')}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-fg-soft mb-1">{t('cohortForm.nameLabel')} *</label>
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-soft mb-1">{t('cohortForm.sessionType')}</label>
                  <select
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value as CohortType })}
                    className="w-full border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  >
                    <option value="Day">{t('sessionType.Day')}</option>
                    <option value="Evening">{t('sessionType.Evening')}</option>
                    <option value="Weekend">{t('sessionType.Weekend')}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-soft mb-1">{t('cohort.startTime')}</label>
                  <input
                    type="time"
                    value={editForm.scheduleTime}
                    onChange={(e) => setEditForm({ ...editForm, scheduleTime: e.target.value })}
                    className="w-full border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-fg-soft mb-1">{t('cohort.room')}</label>
                  <input
                    type="text"
                    value={editForm.room}
                    onChange={(e) => setEditForm({ ...editForm, room: e.target.value })}
                    placeholder={t('cohort.roomPlaceholder')}
                    className="w-full border border-line-strong rounded-md px-3 py-1.5 text-sm focus:border-accent-600 focus:outline-none"
                  />
                </div>
              </div>
              {editError && <p className="text-xs text-danger">{editError}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-primary text-white px-4 py-1.5 rounded-md text-xs font-medium hover:bg-primary-hover disabled:opacity-50"
                >
                  {savingEdit ? t('common.saving') : t('common.saveChanges')}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="bg-line text-fg-soft px-4 py-1.5 rounded-md text-xs font-medium hover:bg-line-strong"
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          )}

          {section === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <MaterialsOverview cohortId={cohortId} onPresent={handlePresentDeck} />
              </div>
              <div>
                <Reminders cohortId={cohortId} />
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
                <PaceEstimator
                  cohortId={cohortId}
                  deckId={selectedDeckId}
                  totalSlides={totalSlides}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
