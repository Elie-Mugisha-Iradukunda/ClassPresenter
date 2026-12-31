import type { Cohort, CohortType } from '../domain/cohorts/cohort.entity';
import type { Progress } from '../domain/progress/progress.entity';
import type { Assignment } from '../domain/assignments/assignment.entity';
import type { DayOfWeek, Schedule } from '../domain/schedules/schedule.entity';
import type { Reminder } from '../domain/reminders/reminder.entity';
import type { PaceEstimate, TimingEvent } from '../domain/timing/timing-event.entity';
import type { Deck } from '../domain/decks/deck.entity';

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  isPrimary: boolean;
}

export type PresentationWindowMode = 'single' | 'single-external' | 'dual' | 'practice';
export interface PdfSlideChangedPayload {
  cohortId: string | null;
  deckId: string;
  slideNumber: number;
}

export interface PdfHighlightRect {
  x: number; // Normalized 0..1 relative to page width
  y: number; // Normalized 0..1 relative to page height
  w: number;
  h: number;
}

export interface PdfHighlight {
  id: string;
  cohortId: string;
  deckId: string;
  pageNumber: number;
  color: string;
  text: string;
  rects: PdfHighlightRect[];
  createdAt: string;
}

export interface ElectronAPI {
  getAppVersion: () => string;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;

  // Cohort operations
  listCohorts: () => Promise<Cohort[]>;
  createCohort: (
    id: string,
    name: string,
    type: CohortType,
    scheduleDate?: string,
    scheduleTime?: string,
    room?: string
  ) => Promise<Cohort>;
  getCohort: (cohortId: string) => Promise<Cohort | null>;
  updateCohort: (
    id: string,
    name?: string,
    type?: CohortType,
    scheduleDate?: string,
    scheduleTime?: string,
    room?: string
  ) => Promise<Cohort | null>;
  deleteCohort: (id: string) => Promise<boolean>;

  // Progress tracking
  recordProgress: (cohortId: string, deckId: string, slideNumber: number) => Promise<{ success: boolean }>;
  getProgress: (cohortId: string, deckId: string) => Promise<Progress | null>;
  listProgressForCohort: (cohortId: string) => Promise<Progress[]>;

  // Assignment operations
  listAssignments: (cohortId: string) => Promise<Assignment[]>;
  getAssignment: (id: string) => Promise<Assignment | null>;
  createAssignment: (assignment: {
    id: string;
    cohortId: string;
    title: string;
    description?: string;
    releaseDate?: string;
    dueDate?: string;
  }) => Promise<Assignment>;
  updateAssignment: (id: string, updates: {
    title?: string;
    description?: string | null;
    releaseDate?: string | null;
    dueDate?: string | null;
  }) => Promise<Assignment | null>;
  deleteAssignment: (id: string) => Promise<boolean>;

  // Schedule operations
  listSchedules: (cohortId: string) => Promise<Schedule[]>;
  getSchedule: (id: string) => Promise<Schedule | null>;
  createSchedule: (schedule: {
    id: string;
    cohortId: string;
    startTime: string;
    endTime: string;
    eventDate?: string | null;
    title?: string | null;
    description?: string | null;
    remind?: boolean;
    dayOfWeek?: DayOfWeek;
  }) => Promise<Schedule>;
  updateSchedule: (id: string, updates: {
    dayOfWeek?: DayOfWeek;
    startTime?: string;
    endTime?: string;
    eventDate?: string | null;
    title?: string | null;
    description?: string | null;
    remind?: boolean;
  }) => Promise<Schedule | null>;
  deleteSchedule: (id: string) => Promise<boolean>;

  // Reminder operations
  getUpcomingAssignments: (cohortId: string) => Promise<Reminder[]>;
  getScheduleToday: (cohortId: string) => Promise<Reminder[]>;

  // Timing operations
  recordTimingEvent: (
    id: string,
    cohortId: string,
    deckId: string,
    slideNumber: number,
    eventType: string,
    durationMs: number
  ) => Promise<{ success: boolean }>;
  listTimingEvents: (cohortId: string, deckId: string) => Promise<TimingEvent[]>;
  getPaceEstimate: (
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number
  ) => Promise<PaceEstimate | null>;

  // Deck operations
  deckGet: (id: string) => Promise<Deck | null>;
  deckGetOrCreate: (
    id: string,
    name: string,
    totalSlides: number,
    cohortId: string,
    filePath?: string | null,
    fileType?: string | null
  ) => Promise<Deck>;
  deckUpdateTotalSlides: (id: string, totalSlides: number) => Promise<Deck | null>;
  deckListByCohort: (cohortId: string) => Promise<Deck[]>;
  deckImportFile: (cohortId: string) => Promise<{
    success?: boolean;
    cancelled?: boolean;
    decks?: Deck[];
  }>;
  deckDelete: (id: string) => Promise<boolean>;

  // Import multiple files for a cohort (no dialog)
  deckImportFiles: (cohortId: string, filePaths: string[]) => Promise<{
    success: boolean;
    decks?: Deck[];
  }>;

  // Select multiple files via dialog (returns paths)
  deckSelectFiles: () => Promise<{
    success?: boolean;
    cancelled?: boolean;
    filePaths?: string[];
    fileNames?: string[];
  }>;

  // PDF operations
  pdfSelectFile: () => Promise<{
    success?: boolean;
    cancelled?: boolean;
    filePath?: string;
    fileName?: string;
    totalSlides?: number;
  }>;
  pdfReadFile: (filePath: string) => Promise<Uint8Array>;
  listDisplays: () => Promise<DisplayInfo[]>;
  pdfOpenPresentation: (
    filePath: string,
    deckId: string,
    cohortId?: string | null,
    options?: { mode?: PresentationWindowMode; displayId?: number }
  ) => Promise<{ success: boolean; windowId?: number; error?: string }>;
  onPdfSlideChanged: (callback: (payload: PdfSlideChangedPayload) => void) => () => void;
  onDeckDeleted: (callback: (payload: { deckId: string }) => void) => () => void;
  pdfListHighlights: (cohortId: string, deckId: string) => Promise<PdfHighlight[]>;
  pdfAddHighlight: (input: {
    id: string;
    cohortId: string;
    deckId: string;
    pageNumber: number;
    color: string;
    text: string;
    rects: PdfHighlightRect[];
  }) => Promise<PdfHighlight>;
  pdfDeleteHighlight: (id: string) => Promise<boolean>;

  // Window controls (custom title bar / frameless window)
  windowMinimize: () => Promise<void>;
  windowMaximize: () => Promise<void>;
  windowUnmaximize: () => Promise<void>;
  windowIsMaximized: () => Promise<boolean>;
  windowClose: () => Promise<void>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
