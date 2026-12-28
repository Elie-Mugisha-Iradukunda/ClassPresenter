export interface ElectronAPI {
  getAppVersion: () => string;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
  listCohorts: () => Promise<Array<{
    id: string;
    name: string;
    type: string;
    schedule_date: string | null;
    schedule_time: string | null;
    created_at: string;
    updated_at: string;
  }>>;
  createCohort: (
    id: string,
    name: string,
    type: string,
    scheduleDate?: string,
    scheduleTime?: string
  ) => Promise<{
    id: string;
    name: string;
    type: string;
    changes: number;
  }>;
  getCohort: (cohortId: string) => Promise<{
    id: string;
    name: string;
    type: string;
    schedule_date: string | null;
    schedule_time: string | null;
    created_at: string;
    updated_at: string;
  } | null>;
  updateCohort: (
    id: string,
    name?: string,
    type?: string,
    scheduleDate?: string,
    scheduleTime?: string
  ) => Promise<{ id: string; changes: number }>;
  deleteCohort: (id: string) => Promise<{ id: string; changes: number }>;
  // Progress tracking (Feature #3, Step 3.2)
  recordProgress: (cohortId: string, deckId: string, slideNumber: number) => Promise<unknown>;
  getProgress: (cohortId: string, deckId: string) => Promise<{
    id: string;
    cohort_id: string;
    deck_id: string;
    slide_number: number;
    updated_at: string;
  } | null>;
  listProgressForCohort: (cohortId: string) => Promise<Array<{
    id: string;
    cohort_id: string;
    deck_id: string;
    slide_number: number;
    updated_at: string;
  }>>;
  // Assignment operations (Feature #4, Step 4.1)
  listAssignments: (cohortId: string) => Promise<Array<{
    id: string;
    cohort_id: string;
    title: string;
    description: string | null;
    release_date: string | null;
    due_date: string | null;
    created_at: string;
    updated_at: string;
  }>>;
  getAssignment: (id: string) => Promise<{
    id: string;
    cohort_id: string;
    title: string;
    description: string | null;
    release_date: string | null;
    due_date: string | null;
    created_at: string;
    updated_at: string;
  } | null>;
  createAssignment: (assignment: {
    id: string;
    cohort_id: string;
    title: string;
    description?: string;
    release_date?: string;
    due_date?: string;
  }) => Promise<{ id: string; changes: number }>;
  updateAssignment: (id: string, updates: {
    title?: string;
    description?: string;
    release_date?: string;
    due_date?: string;
  }) => Promise<{ id: string; changes: number }>;
  deleteAssignment: (id: string) => Promise<{ id: string; changes: number }>;
  // Schedule operations (Feature #4, Step 4.2)
  listSchedules: (cohortId: string) => Promise<Array<{
    id: string;
    cohort_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    created_at: string;
  }>>;
  getSchedule: (id: string) => Promise<{
    id: string;
    cohort_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    created_at: string;
  } | null>;
  createSchedule: (schedule: {
    id: string;
    cohort_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
  }) => Promise<{ id: string; changes: number }>;
  updateSchedule: (id: string, updates: {
    day_of_week?: number;
    start_time?: string;
    end_time?: string;
  }) => Promise<{ id: string; changes: number }>;
  deleteSchedule: (id: string) => Promise<{ id: string; changes: number }>;
  // Reminder operations (Feature #4, Step 4.3)
  getUpcomingAssignments: (cohortId: string) => Promise<Array<{
    id: string;
    cohort_id: string;
    title: string;
    description: string | null;
    release_date: string | null;
    due_date: string | null;
    created_at: string;
    updated_at: string;
  }>>;
  getScheduleToday: (cohortId: string) => Promise<Array<{
    id: string;
    cohort_id: string;
    day_of_week: number;
    start_time: string;
    end_time: string;
    created_at: string;
  }>>;
  // Timing operations (Feature #5)
  recordTimingEvent: (
    id: string,
    cohortId: string,
    deckId: string,
    slideNumber: number,
    eventType: string,
    durationMs: number
  ) => Promise<unknown>;
  listTimingEvents: (
    cohortId: string,
    deckId: string
  ) => Promise<Array<{
    id: string;
    cohort_id: string;
    deck_id: string;
    slide_number: number;
    event_type: string;
    duration_ms: number;
    created_at: string;
  }>>;
  getPaceEstimate: (
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number
  ) => Promise<{
    averageMsPerSlide: number;
    estimatedRemainingSlides: number;
    estimatedRemainingMs: number;
    estimatedRemainingMinutes: number;
    confidence: string;
    sampleSize: number;
  } | null>;
  // Deck operations (Feature #5 - deck metadata)
  deckGet: (id: string) => Promise<{
    id: string;
    cohortId: string;
    name: string;
    totalSlides: number;
    filePath: string | null;
    fileType: string | null;
    createdAt: string;
    updatedAt: string;
  } | null>;
  deckGetOrCreate: (
    id: string,
    name: string,
    totalSlides: number,
    cohortId: string,
    filePath?: string | null,
    fileType?: string | null
  ) => Promise<{
    id: string;
    cohortId: string;
    name: string;
    totalSlides: number;
    filePath: string | null;
    fileType: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  deckUpdateTotalSlides: (
    id: string,
    totalSlides: number
  ) => Promise<unknown>;
  deckListByCohort: (cohortId: string) => Promise<Array<{
    id: string;
    cohortId: string;
    name: string;
    totalSlides: number;
    filePath: string | null;
    fileType: string | null;
    createdAt: string;
    updatedAt: string;
  }>>;
  deckImportFile: (cohortId: string) => Promise<{
    success: boolean;
    cancelled?: boolean;
    decks?: Array<{
      id: string;
      cohortId: string;
      name: string;
      totalSlides: number;
      filePath: string | null;
      fileType: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
  }>;
  deckDelete: (id: string) => Promise<unknown>;
  pdfOpenPresentation: (filePath: string, deckId: string) => Promise<unknown>;

  // Import multiple files for a cohort (no dialog)
  deckImportFiles: (cohortId: string, filePaths: string[]) => Promise<{
    success: boolean;
    decks?: Array<{
      id: string;
      cohortId: string;
      name: string;
      totalSlides: number;
      filePath: string | null;
      fileType: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
  }>;

  // Select multiple files via dialog (returns paths)
  deckSelectFiles: () => Promise<{
    success: boolean;
    cancelled?: boolean;
    filePaths?: string[];
    fileNames?: string[];
  }>;

  // Window controls (custom title bar / frameless window)
  windowMinimize: () => Promise<unknown>;
  windowMaximize: () => Promise<unknown>;
  windowUnmaximize: () => Promise<unknown>;
  windowIsMaximized: () => Promise<boolean>;
  windowClose: () => Promise<unknown>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
