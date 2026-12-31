import { useCallback, useEffect, useState } from 'react';
import type { Cohort } from '../../../domain/cohorts/cohort.entity';
import { CohortRepositoryIpc } from '../../../adapters/ipc/cohort.ipc';
import { PlusIcon, TrashIcon, UsersIcon } from '../common/Icons';
import { useT } from '../../../i18n/LanguageProvider';

const cohortRepo = new CohortRepositoryIpc();

interface CohortsListTabProps {
  onOpenCohortTab: (cohortId: string, cohortName: string) => void;
  onOpenCohortForm: () => void;
}

export function CohortsListTab({ onOpenCohortTab, onOpenCohortForm }: CohortsListTabProps) {
  const { t } = useT();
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
      setError(t('cohorts.errorLoad', { msg: (err as Error).message }));
    } finally {
      setLoading(false);
    }
  }, [t]);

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
      setError(t('cohorts.errorDelete', { msg: (err as Error).message }));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-canvas p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-fg flex items-center gap-2">
              <UsersIcon className="w-5 h-5 text-sky" />
              {t('cohorts.title')}
            </h1>
            <p className="text-sm text-muted mt-0.5">{t('cohorts.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onOpenCohortForm}
            className="inline-flex items-center gap-1.5 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-xs font-medium"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {t('common.newCohort')}
          </button>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-danger-soft border border-danger-border text-xs text-danger">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-faint">{t('cohorts.loading')}</div>
        ) : cohorts.length === 0 ? (
          <div className="bg-surface p-12 rounded-xl border border-line text-center">
            <div className="w-14 h-14 bg-sky-soft text-sky rounded-full flex items-center justify-center mx-auto mb-4">
              <UsersIcon className="w-7 h-7" />
            </div>
            <h3 className="text-base font-semibold text-fg mb-1">{t('cohorts.emptyTitle')}</h3>
            <p className="text-sm text-muted mb-5">{t('cohorts.emptyBody')}</p>
            <button
              type="button"
              onClick={onOpenCohortForm}
              className="bg-primary text-white px-5 py-2 rounded-lg hover:bg-primary-hover transition text-xs font-medium"
            >
              {t('cohorts.create')}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {cohorts.map((cohort) => {
              const confirming = confirmDeleteId === cohort.id;
              return (
                <div
                  key={cohort.id}
                  className="bg-surface rounded-xl border border-line hover:border-accent-600/50 transition flex items-center justify-between pr-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenCohortTab(cohort.id, cohort.name)}
                    className="flex-1 text-left p-4 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-600"
                  >
                    <div className="flex items-center gap-2.5 mb-1">
                      <span className="w-8 h-8 rounded-lg bg-primary text-white text-xs font-semibold flex items-center justify-center shrink-0">
                        {cohort.name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm text-fg truncate">
                            {cohort.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-3 text-fg-soft shrink-0">
                            {cohort.type}
                          </span>
                        </div>
                        <p className="text-xs text-muted mt-0.5">
                          {cohort.scheduleDate ? cohort.scheduleDate : t('cohorts.noSession')}
                          {cohort.scheduleTime ? ` · ${cohort.scheduleTime}` : ''}
                          {cohort.room ? ` · ${t('common.room', { room: cohort.room })}` : ''}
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
                        {deleting === cohort.id ? t('common.deleting') : t('common.confirm')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-md bg-surface-3 text-muted text-xs hover:bg-line"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cohort.id)}
                      className="p-2 rounded-md text-faint hover:text-danger hover:bg-danger-soft transition shrink-0"
                      title={t('cohorts.deleteTitle', { name: cohort.name })}
                      aria-label={t('cohorts.deleteTitle', { name: cohort.name })}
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
