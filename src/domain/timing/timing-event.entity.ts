export type TimingEventType = 'slide_active' | 'pause' | 'resume' | 'idle';

export interface TimingEvent {
  id: string;
  cohortId: string;
  deckId: string;
  slideNumber: number;
  eventType: TimingEventType;
  durationMs: number;
  createdAt: string;
}

export interface CreateTimingEventInput {
  id: string;
  cohortId: string;
  deckId: string;
  slideNumber: number;
  eventType: TimingEventType;
  durationMs: number;
}

export function isValidEventType(type: string): type is TimingEventType {
  return type === 'slide_active' || type === 'pause' || type === 'resume' || type === 'idle';
}

export function createTimingEvent(input: CreateTimingEventInput, now: string): TimingEvent {
  if (!isValidEventType(input.eventType)) {
    throw new Error(`Invalid event type: ${input.eventType}`);
  }
  if (input.durationMs < 0) {
    throw new Error('Duration cannot be negative');
  }
  return {
    id: input.id,
    cohortId: input.cohortId,
    deckId: input.deckId,
    slideNumber: input.slideNumber,
    eventType: input.eventType,
    durationMs: input.durationMs,
    createdAt: now,
  };
}

export interface PaceEstimate {
  averageMsPerSlide: number;
  estimatedRemainingSlides: number;
  estimatedRemainingMs: number;
  estimatedRemainingMinutes: number;
  confidence: 'rough' | 'moderate' | 'high';
  sampleSize: number; // number of slide_active events used
}

export function computePace(
  events: TimingEvent[],
  totalSlides: number,
  currentSlide: number,
): PaceEstimate | null {
  if (events.length === 0) return null;

  // Filter to slide_active events only (actual time spent viewing slides)
  const activeEvents = events.filter((e) => e.eventType === 'slide_active');

  if (activeEvents.length === 0) return null;

  // Compute average time per slide (in ms)
  const totalActiveMs = activeEvents.reduce((sum, e) => sum + e.durationMs, 0);
  const averageMsPerSlide = totalActiveMs / activeEvents.length;

  // Remaining slides
  const remainingSlides = Math.max(0, totalSlides - currentSlide);

  // Estimated remaining time
  const estimatedRemainingMs = remainingSlides * averageMsPerSlide;
  const estimatedRemainingMinutes = Math.ceil(estimatedRemainingMs / (1000 * 60));

  // Confidence based on sample size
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
}
