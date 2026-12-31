import { useCallback, useEffect, useState } from 'react';
import type { Assignment } from '../../../domain/assignments/assignment.entity';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import { AssignmentRepositoryIpc } from '../../../adapters/ipc/assignment.ipc';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { formatShortDate } from '../../utils/format';
import { ClipboardIcon } from '../common/Icons';
import { useT } from '../../../i18n/LanguageProvider';

const cohortRepo = new CohortRepositoryIpc();
const assignmentRepo = new AssignmentRepositoryIpc();

interface Row {
  assignment: Assignment;
  cohort: Cohort;
  isOverdue: boolean;
}

interface AssignmentsOverviewTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
}

export function AssignmentsOverviewTab({ onOpenCohortTab }: AssignmentsOverviewTabProps) {
  const { t, lang } = useT();
  const [rows, setRows] = useState<Row[]>([]);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [cohortFilter, setCohortFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'overdue' | 'upcoming'>('all');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await cohortRepo.list();
      setCohorts(list);
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const all: Row[] = [];
      await Promise.all(
        list.map(async (cohort) => {
          const items = await assignmentRepo.listByCohort(cohort.id);
          for (const assignment of items) {
            const isOverdue = assignment.dueDate
              ? new Date(`${assignment.dueDate}T23:59:59`) < todayStart
              : false;
            all.push({ assignment, cohort, isOverdue });
          }
        })
      );
      all.sort((a, b) => (a.assignment.dueDate ?? '9999-99-99').localeCompare(b.assignment.dueDate ?? '9999-99-99'));
      setRows(all);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((r) => {
    if (cohortFilter !== 'all' && r.cohort.id !== cohortFilter) return false;
    if (statusFilter === 'overdue' && !r.isOverdue) return false;
    if (statusFilter === 'upcoming' && r.isOverdue) return false;
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto bg-canvas p-6">
      <div className="max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-fg flex items-center gap-2">
              <ClipboardIcon className="w-5 h-5 text-warning" />
              {t('assignOverview.title')}
            </h1>
            <p className="text-sm text-muted mt-0.5">{t('assignOverview.subtitle')}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              className="text-xs bg-surface border border-line rounded-md px-2.5 py-1.5 text-fg-soft focus:outline-none focus:border-accent-600"
            >
              <option value="all">{t('assignOverview.allCohorts')}</option>
              {cohorts.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <div className="inline-flex rounded-md border border-line bg-surface p-0.5 text-xs">
              {(['all', 'overdue', 'upcoming'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`px-2.5 py-1 rounded capitalize transition ${
                    statusFilter === status
                      ? 'bg-primary text-white font-medium'
                      : 'text-muted hover:bg-surface-3'
                  }`}
                >
                  {t(`assignOverview.filter.${status}` as 'assignOverview.filter.all')}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-line overflow-hidden">
          {loading ? (
            <div className="py-12 text-center text-sm text-faint">{t('assignOverview.loading')}</div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted">
              {t('assignOverview.noMatch')}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-surface-2 border-b border-line text-xs text-muted uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">{t('assignOverview.colTitle')}</th>
                  <th className="px-4 py-2.5 text-left font-medium">{t('assignOverview.colCohort')}</th>
                  <th className="px-4 py-2.5 text-left font-medium">{t('assignOverview.colReleased')}</th>
                  <th className="px-4 py-2.5 text-left font-medium">{t('assignOverview.colDue')}</th>
                  <th className="px-4 py-2.5 text-left font-medium">{t('assignOverview.colStatus')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map(({ assignment, cohort, isOverdue }) => (
                  <tr key={assignment.id} className="hover:bg-surface-2/80">
                    <td className="px-4 py-3">
                      <div className="font-medium text-fg">{assignment.title}</div>
                      {assignment.description && (
                        <div className="text-xs text-muted truncate max-w-md">{assignment.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                        className="text-xs font-medium text-sky hover:underline"
                      >
                        {cohort.name}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted">
                      {formatShortDate(assignment.releaseDate, lang)}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-fg-soft">
                      {formatShortDate(assignment.dueDate, lang)}
                    </td>
                    <td className="px-4 py-3">
                      {!assignment.dueDate ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-surface-3 text-muted">{t('assignOverview.noDue')}</span>
                      ) : isOverdue ? (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-danger-soft text-danger border border-danger-border font-medium">{t('home.overdue')}</span>
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-success-soft text-success border border-success-border">{t('assignOverview.upcoming')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
