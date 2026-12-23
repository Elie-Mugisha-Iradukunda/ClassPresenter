import Database from 'better-sqlite3';
import type { TimingEventRepository } from '../../../src/domain/timing/timing-event.repository';
import type {
  TimingEvent,
  CreateTimingEventInput,
  PaceEstimate,
} from '../../../src/domain/timing/timing-event.entity';

export class TimingEventRepositorySqlite implements TimingEventRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateTimingEventInput): Promise<TimingEvent> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO timing_events (id, cohort_id, deck_id, slide_number, event_type, duration_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        input.cohortId,
        input.deckId,
        input.slideNumber,
        input.eventType,
        input.durationMs,
        now,
      );
    return Promise.resolve({
      id: input.id,
      cohortId: input.cohortId,
      deckId: input.deckId,
      slideNumber: input.slideNumber,
      eventType: input.eventType,
      durationMs: input.durationMs,
      createdAt: now,
    });
  }

  listByCohortAndDeck(cohortId: string, deckId: string): Promise<TimingEvent[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM timing_events WHERE cohort_id = ? AND deck_id = ? ORDER BY created_at ASC'
      )
      .all(cohortId, deckId) as Array<{
        id: string;
        cohort_id: string;
        deck_id: string;
        slide_number: number;
        event_type: string;
        duration_ms: number;
        created_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  listByCohort(cohortId: string): Promise<TimingEvent[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM timing_events WHERE cohort_id = ? ORDER BY created_at ASC'
      )
      .all(cohortId) as Array<{
        id: string;
        cohort_id: string;
        deck_id: string;
        slide_number: number;
        event_type: string;
        duration_ms: number;
        created_at: string;
      }>;
    return Promise.resolve(rows.map(this.mapRow));
  }

  computePace(
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number,
  ): Promise<PaceEstimate | null> {
    const events = this.listByCohortAndDeck(cohortId, deckId);
    return events.then((evts) => {
      const activeEvents = evts.filter((e) => e.eventType === 'slide_active');
      if (activeEvents.length === 0) return null;

      const totalActiveMs = activeEvents.reduce((sum, e) => sum + e.durationMs, 0);
      const averageMsPerSlide = totalActiveMs / activeEvents.length;
      const remainingSlides = Math.max(0, totalSlides - currentSlide);
      const estimatedRemainingMs = remainingSlides * averageMsPerSlide;
      const estimatedRemainingMinutes = Math.ceil(estimatedRemainingMs / (1000 * 60));

      let confidence: 'rough' | 'moderate' | 'high';
      if (activeEvents.length < 5) {
        confidence = 'rough';
      } else if (activeEvents.length < 20) {
        confidence = 'moderate';
      } else {
        confidence = 'high';
      }

      return {
        averageMsPerSlide,
        estimatedRemainingSlides: remainingSlides,
        estimatedRemainingMs,
        estimatedRemainingMinutes,
        confidence,
        sampleSize: activeEvents.length,
      };
    });
  }

  private mapRow(row: {
    id: string;
    cohort_id: string;
    deck_id: string;
    slide_number: number;
    event_type: string;
    duration_ms: number;
    created_at: string;
  }): TimingEvent {
    return {
      id: row.id,
      cohortId: row.cohort_id,
      deckId: row.deck_id,
      slideNumber: row.slide_number,
      eventType: row.event_type as TimingEvent['eventType'],
      durationMs: row.duration_ms,
      createdAt: row.created_at,
    };
  }
}
