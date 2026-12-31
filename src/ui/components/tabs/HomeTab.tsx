import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import type { Deck } from '../../../domain/decks/deck.entity';
import type { Reminder } from '../../../domain/reminders/reminder.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { DeckRepositoryIpc } from '../../../adapters/ipc/deck.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { ReminderRepositoryIpc } from '../../../adapters/ipc/reminder.ipc';
import { formatRelativeTime, formatShortDate } from '../../utils/format';
import { useT } from '../../../i18n/LanguageProvider';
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
import { LogoMark } from '../common/Logo';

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
  const { t, lang } = useT();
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
    <div className="flex flex-1 min-h-0 bg-canvas">
      {/* WPS-style left navigation rail */}
      <aside className="w-56 shrink-0 bg-surface border-r border-line flex flex-col justify-between py-4 px-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 px-2.5 pb-3 mb-2 border-b border-line">
            <LogoMark size={30} title="" />
            <div>
              <div className="text-[13px] font-semibold text-fg leading-tight">
                {t('home.brandTitle')}
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                {t('home.brandSubtitle')}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCohortForm}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mb-2 rounded-lg bg-primary text-white text-[13px] font-medium hover:bg-primary-hover transition"
          >
            <PlusIcon className="w-4 h-4" />
            {t('common.newCohort')}
          </button>

          <button
            type="button"
            onClick={onOpenStandalonePresenter}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 mb-3 rounded-lg border border-line bg-surface text-fg text-[13px] font-medium hover:bg-surface-2 transition"
          >
            <FilePdfIcon className="w-4 h-4 text-danger" />
            {t('common.openPdf')}
          </button>

          <div className="pt-1 space-y-0.5">
            <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-sky-soft/70 text-sky text-[13px] font-medium">
              <HomeIcon className="w-4 h-4" />
              {t('home.navHome')}
            </div>
            <button
              type="button"
              onClick={onOpenCohortsTab}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-fg-soft hover:bg-surface-3 text-[13px] transition"
            >
              <span className="flex items-center gap-2.5">
                <UsersIcon className="w-4 h-4 text-muted" />
                {t('home.navCohorts')}
              </span>
              <span className="text-[11px] text-muted tabular-nums">{cohortCount}</span>
            </button>
            <button
              type="button"
              onClick={onOpenAssignments}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-fg-soft hover:bg-surface-3 text-[13px] transition"
            >
              <ClipboardIcon className="w-4 h-4 text-warning" />
              {t('home.navAssignments')}
            </button>
            <button
              type="button"
              onClick={onOpenSchedule}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-fg-soft hover:bg-surface-3 text-[13px] transition"
            >
              <CalendarIcon className="w-4 h-4 text-info" />
              {t('home.navSchedule')}
            </button>
            <button
              type="button"
              onClick={onOpenPace}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-fg-soft hover:bg-surface-3 text-[13px] transition"
            >
              <ClockIcon className="w-4 h-4 text-purple" />
              {t('home.navPace')}
            </button>
          </div>
        </div>

        <div className="px-2.5 pt-3 border-t border-line text-[11px] text-muted">
          {t(todayClasses.length === 1 ? 'home.classesToday.one' : 'home.classesToday.other', {
            count: todayClasses.length,
            overdue: deadlines.filter((d) => d.isOverdue).length,
          })}
        </div>
      </aside>

      {/* Main start page */}
      <main className="flex-1 overflow-y-auto px-8 py-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-end justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-fg tracking-tight">
                {t('home.title')}
              </h1>
              <p className="text-sm text-muted mt-0.5">{t('home.subtitle')}</p>
            </div>
            <span className="text-xs text-muted bg-surface border border-line px-2.5 py-1 rounded-full">
              {new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>

          {/* Resume Recent */}
          <section className="bg-surface rounded-xl border border-line p-5">
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-sm font-semibold text-fg">{t('home.resumeRecent')}</h2>
              <button
                type="button"
                onClick={onOpenCohortsTab}
                className="text-xs text-sky hover:underline font-medium"
              >
                {t('home.viewAllCohorts')}
              </button>
            </div>

            {loading ? (
              <div className="py-8 text-center text-sm text-faint">{t('home.loadingRecent')}</div>
            ) : recentItems.length === 0 ? (
              <div className="py-6 px-4 rounded-lg bg-surface-2 border border-dashed border-line-strong flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-fg">{t('home.noRecentTitle')}</p>
                  <p className="text-xs text-muted mt-0.5">{t('home.noRecentBody')}</p>
                </div>
                <button
                  type="button"
                  onClick={cohortCount > 0 ? onOpenCohortsTab : onOpenCohortForm}
                  className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary-hover transition shrink-0"
                >
                  {cohortCount > 0 ? t('home.openCohorts') : t('home.createCohort')}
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
                      className="group p-3.5 rounded-lg border border-line hover:border-accent-600/50 hover:bg-surface-2/70 transition flex items-center gap-3"
                    >
                      <span className="w-9 h-10 rounded-md bg-danger-soft border border-danger-border text-danger flex items-center justify-center shrink-0">
                        <FilePdfIcon className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium text-fg truncate">{deck.name}</p>
                        </div>
                        <p className="text-xs text-muted truncate mt-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                            className="hover:text-sky hover:underline"
                          >
                            {cohort.name}
                          </button>
                          {' · '}
                          <span className="tabular-nums">
                            {t('common.slide')} {slideNumber}
                            {deck.totalSlides > 0 ? ` / ${deck.totalSlides}` : ''}
                          </span>
                          {' · '}
                          {formatRelativeTime(updatedAt, lang)}
                        </p>
                        {deck.totalSlides > 0 && (
                          <div className="mt-2 h-1.5 w-full rounded-full bg-line overflow-hidden">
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
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-white text-xs font-medium hover:bg-accent-600 transition shrink-0"
                        title={t('home.resumeTitle', { name: deck.name, slide: slideNumber })}
                      >
                        <PlayIcon className="w-3 h-3" />
                        {t('common.resume')}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Classes + Upcoming Deadlines */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-surface rounded-xl border border-line p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
                  <CalendarIcon className="w-4 h-4 text-info" />
                  {t('home.todayClasses')}
                </h2>
                <button
                  type="button"
                  onClick={onOpenSchedule}
                  className="text-xs text-sky hover:underline font-medium"
                >
                  {t('home.fullTimetable')}
                </button>
              </div>
              {todayClasses.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center">{t('home.noClassesToday')}</p>
              ) : (
                <div className="divide-y divide-line">
                  {todayClasses.map(({ cohort, reminder }) => (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                      className="w-full py-2.5 flex items-center justify-between text-left hover:bg-surface-2 -mx-2 px-2 rounded-md transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-fg truncate">{cohort.name}</p>
                        <p className="text-xs text-muted">
                          {cohort.type}
                          {cohort.room ? ` · ${t('home.room', { room: cohort.room })}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-medium text-fg-soft bg-surface-3 px-2 py-1 rounded shrink-0">
                        {reminder.startTime} – {reminder.endTime}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-surface rounded-xl border border-line p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-fg flex items-center gap-2">
                  <ClipboardIcon className="w-4 h-4 text-warning" />
                  {t('home.upcomingAssignments')}
                </h2>
                <button
                  type="button"
                  onClick={onOpenAssignments}
                  className="text-xs text-sky hover:underline font-medium"
                >
                  {t('home.allAssignments')}
                </button>
              </div>
              {deadlines.length === 0 ? (
                <p className="text-xs text-muted py-4 text-center">{t('home.noDeadlines')}</p>
              ) : (
                <div className="divide-y divide-line">
                  {deadlines.map(({ cohort, reminder, isOverdue }) => (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                      className="w-full py-2.5 flex items-center justify-between text-left hover:bg-surface-2 -mx-2 px-2 rounded-md transition gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-fg truncate">{reminder.title}</p>
                        <p className="text-xs text-muted truncate">{cohort.name}</p>
                      </div>
                      <span
                        className={`text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                          isOverdue
                            ? 'bg-danger-soft text-danger border border-danger-border'
                            : 'bg-warning-soft text-warning border border-warning-border'
                        }`}
                      >
                        {isOverdue ? `${t('home.overdue')} · ` : ''}
                        {formatShortDate(reminder.dueDate, lang)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Quick Tools */}
          <section>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
              {t('home.quickTools')}
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={onOpenCohortsTab}
                className="p-4 rounded-xl bg-surface border border-line hover:border-accent-600/50 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-sky-soft text-sky flex items-center justify-center mb-3">
                  <UsersIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-fg">{t('home.qtCohorts')}</p>
                <p className="text-xs text-muted mt-0.5">{t('home.qtCohortsBody')}</p>
              </button>

              <button
                type="button"
                onClick={onOpenStandalonePresenter}
                className="p-4 rounded-xl bg-surface border border-line hover:border-danger-border/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-danger-soft text-danger flex items-center justify-center mb-3">
                  <FilePdfIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-fg">{t('home.qtPresentPdf')}</p>
                <p className="text-xs text-muted mt-0.5">{t('home.qtPresentPdfBody')}</p>
              </button>

              <button
                type="button"
                onClick={onOpenAssignments}
                className="p-4 rounded-xl bg-surface border border-line hover:border-warning-border/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-warning-soft text-warning flex items-center justify-center mb-3">
                  <ClipboardIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-fg">{t('home.qtAssignments')}</p>
                <p className="text-xs text-muted mt-0.5">{t('home.qtAssignmentsBody')}</p>
              </button>

              <button
                type="button"
                onClick={onOpenSchedule}
                className="p-4 rounded-xl bg-surface border border-line hover:border-info-border/60 hover:shadow-xs transition text-left"
              >
                <span className="w-9 h-9 rounded-lg bg-info-soft text-info flex items-center justify-center mb-3">
                  <CalendarIcon className="w-5 h-5" />
                </span>
                <p className="text-sm font-semibold text-fg">{t('home.qtSchedule')}</p>
                <p className="text-xs text-muted mt-0.5">{t('home.qtScheduleBody')}</p>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
