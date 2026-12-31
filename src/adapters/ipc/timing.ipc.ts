import type { TimingEventRepository } from '../../domain/timing/timing-event.repository';
import type { TimingEvent, CreateTimingEventInput, PaceEstimate } from '../../domain/timing/timing-event.entity';

const api = window.electronAPI;

export class TimingEventRepositoryIpc implements TimingEventRepository {
  async create(input: CreateTimingEventInput): Promise<TimingEvent> {
    await api.recordTimingEvent(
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
    return api.listTimingEvents(cohortId, deckId);
  }

  async listByCohort(_cohortId: string): Promise<TimingEvent[]> {
    throw new Error('listByCohort not yet implemented via IPC');
  }

  async computePace(
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number,
  ): Promise<PaceEstimate | null> {
    return api.getPaceEstimate(cohortId, deckId, totalSlides, currentSlide);
  }
}
