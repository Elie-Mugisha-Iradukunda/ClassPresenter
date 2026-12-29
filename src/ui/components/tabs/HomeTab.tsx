import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { Reminder } from '../../../domain/reminders/reminder.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { ReminderRepositoryIpc } from '../../../adapters/ipc/reminder.ipc';
import { formatRelativeTime, formatShortDate } from '../../utils/format';
import {
  CalendarIcon,
  ClipboardIcon,
  ClockIcon,
  FilePdfIcon,
  HomeIcon,
  PlayIcon,
  PlusIcon,
  UsersIcon,
} from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();
const deckRepo = new DeckRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();
const reminderRepo = new ReminderRepositoryIpc();

interface RecentResumeItem {
  cohort: Cohort;
  deck: Deck;
  slideNumber: number;
  updatedAt: string;
}

interface TodayClassItem {
  cohort: Cohort;
  reminder: Reminder;
}

interface DeadlineItem {
  cohort: Cohort;
  reminder: Reminder;
  isOverdue: boolean;
}

interface HomeTabProps {
  onOpenCohortsTab: () => void;
  onOpenCohortForm: () => void;
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
  onResumeDeck: (deckId: string, cohortId: string) => void;
  onOpenStandalonePresenter: () => void;
  onOpenAssignments: () => void;
  onOpenSchedule: () => void;
  onOpenPace: () => void;
}

export function HomeTab({
  onOpenCohortsTab,
  onOpenCohortForm,
  onOpenCohortTab,
  onResumeDeck,
  onOpenStandalonePresenter,
  onOpenAssignments,
  onOpenSchedule,
  onOpenPace,
}: HomeTabProps) {
  const [recentItems, setRecentItems] = useState<RecentResumeItem[]>([]);
  const [todayClasses, setTodayClasses] = useState<TodayClassItem[]>([]);
  const [deadlines, setDeadlines] = useState<DeadlineItem[]>([]);
  const [cohortCount, setCohortCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      const cohorts = await cohortRepo.list();
      setCohortCount(cohorts.length);

      const resumes: RecentResumeItem[] = [];
      const classes: TodayClassItem[] = [];
      const upcoming: DeadlineItem[] = [];

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      await Promise.all(
        cohorts.map(async (cohort) => {
          const [decks, progressList, todaySched, dueList] = await Promise.all([
            deckRepo.listByCohort(cohort.id),
            progressRepo.listByCohort(cohort.id),
            reminderRepo.getScheduleToday(cohort.id),
            reminderRepo.getUpcomingAssignments(cohort.id, 7),
          ]);

          const deckById = new Map(decks.map((d) => [d.id, d]));
          for (const p of progressList) {
            const deck = deckById.get(p.deckId);
            if (deck) {
              resumes.push({
                cohort,
                deck,
                slideNumber: p.slideNumber,
                updatedAt: p.updatedAt,
              });
            }
          }

          for (const s of todaySched) {
            classes.push({ cohort, reminder: s });
          }

          for (const d of dueList) {
            const isOverdue = d.dueDate ? new Date(`${d.dueDate}T23:59:59`) < todayStart : false;
            upcoming.push({ cohort, reminder: d, isOverdue });
          }
        })
      );

      resumes.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      classes.sort((a, b) => (a.reminder.startTime ?? '').localeCompare(b.reminder.startTime ?? ''));
      upcoming.sort((a, b) => (a.reminder.dueDate ?? '').localeCompare(b.reminder.dueDate ?? ''));

      setRecentItems(resumes.slice(0, 4));
      setTodayClasses(classes);
      setDeadlines(upcoming.slice(0, 5));
    } catch (err) {
      console.error('[HomeTab] Failed to load dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged(() => {
      void loadDashboard();
    });
  }, [loadDashboard]);

  return (
    <div className="flex flex-1 min-h-0 bg-[#f3f6fa]">
      {/* WPS-style left navigation rail */}
      <aside className="w-56 shrink-0 bg-white border-r border-[#d8e0ea] flex flex-col justify-between py-4 px-3">
        <div className="space-y-1">
          <div className="px-2.5 pb-3 mb-2 border-b border-slate-100">
            <div className="text-[13px] font-semibold text-slate-900 leading-tight">
              Class Presenter
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Offline-first workspace
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCohortForm}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mb-2 rounded-lg bg-[#0f172a] text-white text-[13px] font-medium hover:bg-[#1e293b] transition"
          >
            <PlusIcon className="w-4 h-4" />
            New Cohort
          </button>

          <button
            type="button"
            onClick={onOpenStandalonePresenter}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mb-3 rounded-lg border border-[#d0d9e4] bg-white text-slate-800 text-[13px] font-medium hover:bg-slate-50 transition"
          >
            <FilePdfIcon className="w-4 h-4 text-[#dc2626]" />
            Open PDF
          </button>

          <div className="pt-1 space-y-0.5">
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-accent-100/70 text-accent-700 text-[13px] font-medium">
              <HomeIcon className="w-4 h-4" />
              Home
            </div>
            <button
              type="button"
              onClick={onOpenCohortsTab}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100 text-[13px] transition"
            >
              <span className="flex items-center gap-2.5">
                <UsersIcon className="w-4 h-4 text-slate-500" />
                Cohorts
              </span>
              <span className="text-[11px] text-slate-500 tabular-nums">{cohortCount}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAssignments}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100 text-[13px] transition"
            >
              <ClipboardIcon className="w-4 h-4 text-[#d97706]" />
              Assignments
            </button>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100 text-[13px] transition"
            >
              <CalendarIcon className="w-4 h-4 text-[#2563eb]" />
              Schedule
            </button>
            <button
              type="button"
              onClick={onOpenPace}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-slate-700 hover:bg-slate-100 text-[13px] transition"
            >
              <ClockIcon className="w-4 h-4 text-[#7c3aed]" />
              Pace Overview
            </button>
          </div>
        </div>

        <div className="px-2.5 pt-3 border-t border-slate-100 text-[11px] text-slate-500">
          {todayClasses.length} {todayClasses.length === 1 ? 'class' : 'classes'} today ·{' '}
          {deadlines.filter((d) => d.isOverdue).length} overdue
        </div>
      </aside>

      {/* Main start page */}
      <main className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
                Start
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Pick up where you stopped, check today&apos;s classes, or open a PDF.
              </p>
            </div>
            <span className="text-xs text-slate-500 bg-white border border-[#d8e0ea] px-2.5 py-1 rounded-full">
              {new Date().toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
            </span>
          </div>

          {/* Resume Recent */}
          <section className="bg-white rounded-xl border border-[#d8e0ea] p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-semibold text-slate-900">Resume recent decks</h2>
              <button
                type="button"
                onClick={onOpenCohortsTab}
                className="text-xs text-accent-700 hover:underline font-medium"
              >
                View all cohorts
              </button>
            </div>

            {loading ? (
              <div className="py-8 text-center text-sm text-slate-400">Loading recent sessions…</div>
            ) : recentItems.length === 0 ? (
              <div className="py-6 px-4 rounded-lg bg-[#f8fafc] border border-dashed border-[#cbd5e1] flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-800">No recent presentations yet</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create a cohort, import a PDF, and your stopping point will appear right here.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={cohortCount > 0 ? onOpenCohortsTab : onOpenCohortForm}
                  className="px-4 py-2 rounded-lg bg-[#0f172a] text-white text-xs font-medium hover:bg-[#1e293b] transition shrink-0"
                >
                  {cohortCount > 0 ? 'Open Cohorts' : 'Create Cohort'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {recentItems.map(({ cohort, deck, slideNumber, updatedAt }) => {
                  const pct =
                    deck.totalSlides > 0
                      ? Math.min(100, Math.round((slideNumber / deck.totalSlides) * 100))
                      : 0;
                  return (
                    <div
                      key={`${cohort.id}-${deck.id}`}
                      className="group p-3.5 rounded-lg border border-slate-200 hover:border-accent-600/50 hover:bg-slate-50/70 transition flex items-center gap-3"
                    >
                      <span className="w-9 h-10 rounded-md bg-red-50 border border-red-100 text-[#dc2626] flex items-center justify-center shrink-0">
                        <FilePdfIcon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-slate-900 truncate">{deck.name}</p>
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                            className="hover:text-accent-700 hover:underline"
                          >
                            {cohort.name}
                          </button>
                          {' · '}
                          <span className="tabular-nums">
                            Slide {slideNumber}
                            {deck.totalSlides > 0 ? ` / ${deck.totalSlides}` : ''}
                          </span>
                          {' · '}
                          {formatRelativeTime(updatedAt)}
                        </p>
                        {deck.totalSlides > 0 && (
                          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-accent-600 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onResumeDeck(deck.id, cohort.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#0f172a] text-white text-xs font-medium hover:bg-accent-600 transition shrink-0"
                        title={`Resume ${deck.name} at slide ${slideNumber}`}
                      >
                        <PlayIcon className="w-3 h-3" />
                        Resume
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Classes + Upcoming Deadlines */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white rounded-xl border border-[#d8e0ea] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-[#2563eb]" />
                  Today&apos;s classes
                </h2>
                <button
                  type="button"
                  onClick={onOpenSchedule}
                  className="text-xs text-accent-700 hover:underline font-medium"
                >
                  Full timetable
                </button>
              </div>
              {todayClasses.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No classes scheduled for today.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {todayClasses.map(({ cohort, reminder }) => (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                      className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded-md transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{cohort.name}</p>
                        <p className="text-xs text-slate-500">
                          {cohort.type}
                          {cohort.room ? ` · Room ${cohort.room}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-medium text-slate-700 bg-slate-100 px-2 py-1 rounded shrink-0">
                        {reminder.startTime} – {reminder.endTime}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-xl border border-[#d8e0ea] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <ClipboardIcon className="w-4 h-4 text-[#d97706]" />
                  Upcoming &amp; overdue assignments
                </h2>
                <button
                  type="button"
                  onClick={onOpenAssignments}
                  className="text-xs text-accent-700 hover:underline font-medium"
                >
                  All assignments
                </button>
              </div>
              {deadlines.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No deadlines in the next 7 days.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {deadlines.map(({ cohort, reminder, isOverdue }) => (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                      className="w-full py-2.5 flex items-center justify-between text-left hover:bg-slate-50 -mx-2 px-2 rounded-md transition gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{reminder.title}</p>
                        <p className="text-xs text-slate-500 truncate">{cohort.name}</p>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                          isOverdue
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isOverdue ? 'Overdue · ' : ''}
                        {formatShortDate(reminder.dueDate)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Quick Tools */}
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Quick tools
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={onOpenCohortsTab}
                className="p-4 rounded-xl bg-white border border-[#d8e0ea] hover:border-accent-600/50 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-sky-50 text-[#0284c7] flex items-center justify-center mb-3">
                  <UsersIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">Cohorts</p>
                <p className="text-xs text-slate-500 mt-0.5">Manage classes &amp; materials</p>
              </button>

              <button
                type="button"
                onClick={onOpenStandalonePresenter}
                className="p-4 rounded-xl bg-white border border-[#d8e0ea] hover:border-red-400/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-red-50 text-[#dc2626] flex items-center justify-center mb-3">
                  <FilePdfIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">Present PDF</p>
                <p className="text-xs text-slate-500 mt-0.5">Open any PDF without tracking</p>
              </button>

              <button
                type="button"
                onClick={onOpenAssignments}
                className="p-4 rounded-xl bg-white border border-[#d8e0ea] hover:border-amber-400/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-amber-50 text-[#d97706] flex items-center justify-center mb-3">
                  <ClipboardIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">Assignments</p>
                <p className="text-xs text-slate-500 mt-0.5">Deadlines across all cohorts</p>
              </button>

              <button
                type="button"
                onClick={onOpenSchedule}
                className="p-4 rounded-xl bg-white border border-[#d8e0ea] hover:border-blue-400/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-blue-50 text-[#2563eb] flex items-center justify-center mb-3">
                  <CalendarIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-slate-900">Schedule</p>
                <p className="text-xs text-slate-500 mt-0.5">Weekly teaching timetable</p>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
