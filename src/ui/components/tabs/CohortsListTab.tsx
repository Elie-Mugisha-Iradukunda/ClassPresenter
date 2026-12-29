import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { PlusIcon, TrashIcon, UsersIcon } from '../common/Icons';

const cohortRepo = new CohortRepositoryIpc();

interface CohortsListTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
  onOpenCohortForm: () => void;
}

export function CohortsListTab({ onOpenCohortTab, onOpenCohortForm }: CohortsListTabProps) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadCohorts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cohortRepo.list();
      setCohorts(data);
    } catch (err) {
      setError('Error loading cohorts: ' + (err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCohorts();
  }, [loadCohorts]);

  const deleteCohort = async (cohortId: string) => {
    setDeleting(cohortId);
    try {
      await cohortRepo.delete(cohortId);
      setCohorts((prev) => prev.filter((c) => c.id !== cohortId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError('Error deleting cohort: ' + (err as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#f3f6fa] p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
              <UsersIcon className="w-5 h-5 text-[#0284c7]" />
              Your Cohorts
            </h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Select a cohort to manage materials, progress, assignments, and schedule.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCohortForm}
            className="inline-flex items-center gap-1.5 bg-[#0f172a] text-white px-4 py-2 rounded-lg hover:bg-[#1e293b] transition text-xs font-medium"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            New Cohort
          </button>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-400">Loading cohorts…</div>
        ) : cohorts.length === 0 ? (
          <div className="bg-white p-12 rounded-xl border border-[#d8e0ea] text-center">
            <div className="w-14 h-14 bg-sky-50 text-[#0284c7] rounded-full flex items-center justify-center mx-auto mb-4">
              <UsersIcon className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">No cohorts yet</h3>
            <p className="text-sm text-slate-500 mb-5">
              Create your first cohort to start tracking progress, assignments, and schedules.
            </p>
            <button
              type="button"
              onClick={onOpenCohortForm}
              className="bg-[#0f172a] text-white px-5 py-2 rounded-lg hover:bg-[#1e293b] transition text-xs font-medium"
            >
              Create Cohort
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {cohorts.map((cohort) => {
              const confirming = confirmDeleteId === cohort.id;
              return (
                <div
                  key={cohort.id}
                  className="bg-white rounded-xl border border-[#d8e0ea] hover:border-accent-600/50 transition flex items-center justify-between pr-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                    className="flex-1 text-left p-4 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span className="w-8 h-8 rounded-lg bg-[#0f172a] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {cohort.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm text-slate-900 truncate">
                            {cohort.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 shrink-0">
                            {cohort.type}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {cohort.scheduleDate ? cohort.scheduleDate : 'No session set'}
                          {cohort.scheduleTime ? ` · ${cohort.scheduleTime}` : ''}
                          {cohort.room ? ` · Room ${cohort.room}` : ''}
                        </p>
                      </div>
                    </div>
                  </button>

                  {confirming ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void deleteCohort(cohort.id)}
                        disabled={deleting === cohort.id}
                        className="px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                      >
                        {deleting === cohort.id ? 'Deleting…' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-xs hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cohort.id)}
                      className="p-2 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition shrink-0"
                      title={`Delete ${cohort.name}`}
                      aria-label={`Delete ${cohort.name}`}
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
