import React, { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';

const cohortRepo = new CohortRepositoryIpc();

interface CohortsListTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
  onOpenCohortForm: () => void;
}

export function CohortsListTab({ onOpenCohortTab, onOpenCohortForm }: CohortsListTabProps) {
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    loadCohorts();
  }, []);

  const loadCohorts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await cohortRepo.list();
      setCohorts(data);
    } catch (err) {
      console.error('Error loading cohorts:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const deleteCohort = async (cohortId: string, cohortName: string) => {
    if (!window.confirm(`Delete cohort "${cohortName}"? This cannot be undone.`)) return;
    setDeleting(cohortId);
    try {
      await cohortRepo.delete(cohortId);
      setCohorts(prev => prev.filter(c => c.id !== cohortId));
    } catch (err) {
      alert('Error deleting cohort: ' + (err as Error).message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="min-h-screen bg-brand-50 p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-brand-900">Your Cohorts</h1>
            <p className="text-brand-600 mt-1">
              View all your teaching cohorts. Click any cohort to open it.
            </p>
          </div>
          <button
            onClick={onOpenCohortForm}
            className="bg-brand-900 text-white px-6 py-2.5 rounded-xl hover:bg-brand-800 transition text-sm font-medium flex items-center gap-2"
          >
            + Create New Cohort
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-96 text-brand-600">
            Loading cohorts...
          </div>
        ) : cohorts.length === 0 ? (
          <div className="bg-white p-12 rounded-2xl shadow border border-brand-200 text-center">
            <div className="w-16 h-16 bg-brand-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 008 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-brand-900 mb-2">No cohorts yet</h3>
            <p className="text-brand-600 mb-6">
              Create your first cohort to start tracking progress, assignments, and schedules.
            </p>
            <button
              onClick={onOpenCohortForm}
              className="bg-brand-900 text-white px-6 py-2.5 rounded-xl hover:bg-brand-800 transition"
            >
              Create Cohort
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {cohorts.map((cohort) => (
              <div
                key={cohort.id}
                className="bg-white p-4 rounded-xl border border-brand-200 hover:border-brand-400 hover:shadow-md transition flex items-center justify-between group"
              >
                <div
                  onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                  className="flex-1 cursor-pointer hover:bg-brand-50 rounded-lg p-2 transition"
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-brand-900 group-hover:text-brand-700 transition">
                      {cohort.name}
                    </h3>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                      cohort.type === 'Day'
                        ? 'bg-brand-100 text-brand-900'
                        : cohort.type === 'Evening'
                        ? 'bg-brand-200 text-brand-900'
                        : 'bg-brand-300 text-brand-900'
                    }`}>
                      {cohort.type}
                    </span>
                  </div>
                  <div className="space-y-1 text-sm text-brand-600">
                    <p className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-brand-400" />
                      {cohort.scheduleDate ? cohort.scheduleDate : 'No schedule date'}
                    </p>
                    <p className="flex items-center gap-2">
                      <span className="w-1 h-1 rounded-full bg-brand-400" />
                      {cohort.scheduleTime ? cohort.scheduleTime : 'No start time set'}
                    </p>
                    {cohort.room && (
                      <p className="flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-brand-400" />
                        Room: {cohort.room}
                      </p>
                    )}
                  </div>
                  <div className="mt-2 text-[10px] text-brand-400 font-mono">
                    Cohort ID: {cohort.id}
                  </div>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteCohort(cohort.id, cohort.name);
                  }}
                  disabled={deleting === cohort.id}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 px-3 py-1.5 rounded transition"
                  title="Delete cohort"
                >
                  {deleting === cohort.id ? 'Deleting...' : 'Delete'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
