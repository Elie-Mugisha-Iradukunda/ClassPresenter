import type { TimingEvent, CreateTimingEventInput, PaceEstimate } from './timing-event.entity';

export interface TimingEventRepository {
  create(input: CreateTimingEventInput): Promise<TimingEvent>;
  listByCohortAndDeck(cohortId: string, deckId: string): Promise<TimingEvent[]>;
  listByCohort(cohortId: string): Promise<TimingEvent[]>;
  computePace(
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number,
  ): Promise<PaceEstimate | null>;
}
