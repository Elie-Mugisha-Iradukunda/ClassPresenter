import type { TimingEventRepository } from '../../domain/timing/timing-event.repository';
import type { TimingEvent, CreateTimingEventInput, PaceEstimate } from '../../domain/timing/timing-event.entity';

const api = window.electronAPI;

export class TimingEventRepositoryIpc implements TimingEventRepository {
  async create(input: CreateTimingEventInput): Promise<TimingEvent> {
    const result = await api.recordTimingEvent(
      input.id,
      input.cohortId,
      input.deckId,
      input.slideNumber,
      input.eventType,
      input.durationMs
    );
    return {
      id: input.id,
      cohortId: input.cohortId,
      deckId: input.deckId,
      slideNumber: input.slideNumber,
      eventType: input.eventType,
      durationMs: input.durationMs,
      createdAt: new Date().toISOString(),
    };
  }

  async listByCohortAndDeck(cohortId: string, deckId: string): Promise<TimingEvent[]> {
    const rows = await api.listTimingEvents(cohortId, deckId);
    return rows.map((r) => ({
      id: r.id,
      cohortId: r.cohort_id,
      deckId: r.deck_id,
      slideNumber: r.slide_number,
      eventType: r.event_type as 'slide_active' | 'pause' | 'resume' | 'idle',
      durationMs: r.duration_ms,
      createdAt: r.created_at,
    }));
  }

  async listByCohort(cohortId: string): Promise<TimingEvent[]> {
    // The IPC handler only supports listByCohortAndDeck; fetch all decks and filter
    // For now, this is a simplified implementation
    throw new Error('listByCohort not yet implemented via IPC');
  }

  async computePace(
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number,
  ): Promise<PaceEstimate | null> {
    const result = await api.getPaceEstimate(cohortId, deckId, totalSlides, currentSlide);
    if (!result) return null;
    return {
      averageMsPerSlide: result.averageMsPerSlide,
      estimatedRemainingSlides: result.estimatedRemainingSlides,
      estimatedRemainingMs: result.estimatedRemainingMs,
      estimatedRemainingMinutes: result.estimatedRemainingMinutes,
      confidence: result.confidence as 'rough' | 'moderate' | 'high',
      sampleSize: result.sampleSize,
    };
  }
}
