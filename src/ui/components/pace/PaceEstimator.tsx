import { useState, useEffect, useCallback } from 'react';
import type { PaceEstimate } from '../../../domain/timing/timing-event.entity';
import { TimingEventRepositoryIpc } from '../../../adapters/ipc/timing.ipc';
import { ProgressRepositoryIpc } from '../../../adapters/ipc/progress.ipc';
import { HelpTip } from '../common/HelpTip';
import { useT } from '../../../i18n/LanguageProvider';

const timingRepo = new TimingEventRepositoryIpc();
const progressRepo = new ProgressRepositoryIpc();

interface PaceEstimatorProps {
  cohortId: string;
  deckId: string;
  totalSlides: number;
}

export function PaceEstimator({ cohortId, deckId, totalSlides }: PaceEstimatorProps) {
  const { t } = useT();
  const [estimate, setEstimate] = useState<PaceEstimate | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const computeEstimate = useCallback(async () => {
    if (!deckId || !totalSlides) return;
    setLoading(true);
    try {
      const saved = await progressRepo.get(cohortId, deckId);
      const currentSlide = saved?.slideNumber ?? 0;
      const result = await timingRepo.computePace(
        cohortId,
        deckId,
        totalSlides,
        currentSlide
      );
      setEstimate(result);
      if (result) {
        setMessage(
          t('pace.message', {
            avg: (result.averageMsPerSlide / 1000).toFixed(1),
            confidence: t(`confidence.${result.confidence}` as 'confidence.rough'),
            samples: result.sampleSize,
          })
        );
      } else {
        setMessage(t('pace.noDataMsg'));
      }
    } catch (err) {
      setMessage(t('pace.error', { msg: (err as Error).message }));
    } finally {
      setLoading(false);
    }
  }, [cohortId, deckId, totalSlides, t]);

  useEffect(() => {
    if (!deckId || !totalSlides) return;
    computeEstimate();
  }, [cohortId, deckId, totalSlides, computeEstimate]);

  useEffect(() => {
    if (!window.electronAPI?.onPdfSlideChanged) return;
    return window.electronAPI.onPdfSlideChanged((payload) => {
      if (payload.cohortId === cohortId && payload.deckId === deckId) {
        computeEstimate();
      }
    });
  }, [cohortId, deckId, computeEstimate]);

  const formatMinutes = (minutes: number): string => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const confidenceColor = (conf: string): string => {
    switch (conf) {
      case 'high':
        return 'text-fg';
      case 'moderate':
        return 'text-muted';
      case 'rough':
        return 'text-faint';
      default:
        return 'text-muted';
    }
  };

  if (!deckId) return null;

  return (
    <div className="bg-surface p-6 rounded-lg shadow mt-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold text-fg">
            {t('pace.estimatorTitle')}
            <HelpTip label={t('pace.estimatorTitle')}>{t('pace.help')}</HelpTip>
          </h2>
          <p className="text-sm text-muted">{t('pace.estimatorSubtitle')}</p>
        </div>
      </div>

      {/* Results */}
      {estimate ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="p-4 bg-surface rounded border border-line">
              <p className="text-xs text-muted uppercase">{t('pace.estLeft')}</p>
              <p className="text-2xl font-bold text-fg font-mono">
                {formatMinutes(estimate.estimatedRemainingMinutes)}
              </p>
            </div>
            <div className="p-4 bg-surface rounded border border-line">
              <p className="text-xs text-muted uppercase">{t('pace.slidesRemaining')}</p>
              <p className="text-2xl font-bold text-fg font-mono">
                {estimate.estimatedRemainingSlides}
              </p>
            </div>
            <div className="p-4 bg-surface rounded border border-line">
              <p className="text-xs text-muted uppercase">{t('pace.avgPerSlide')}</p>
              <p className="text-2xl font-bold text-fg font-mono">
                {(estimate.averageMsPerSlide / 1000).toFixed(1)}s
              </p>
            </div>
          </div>
          <div className="mt-4 p-3 rounded border border-line bg-surface">
            <p className="text-xs font-medium text-fg-soft mb-1">
              {t('pace.confidenceLabel')}{' '}
              <span className={`font-bold ${confidenceColor(estimate.confidence)}`}>
                {t(`confidence.${estimate.confidence}` as 'confidence.rough')}
              </span>
            </p>
            <p className="text-xs text-muted">
              {t('pace.basedOn', { count: estimate.sampleSize })}{' '}
              {estimate.confidence === 'rough'
                ? t('pace.confRoughHint')
                : estimate.confidence === 'moderate'
                ? t('pace.confModerateHint')
                : t('pace.confHighHint')}
            </p>
          </div>
        </>
      ) : (
        <>
          <div className="text-center py-8">
            <p className="text-muted">{t('pace.noData')}</p>
            <p className="text-xs text-faint mt-2">{t('pace.noDataHint')}</p>
          </div>
        </>
      )}

      {message && !loading && (
        <p className="mt-4 text-muted text-sm">{message}</p>
      )}
    </div>
  );
}
