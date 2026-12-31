import { contextBridge, ipcRenderer } from 'electron';

// Expose a minimal, safe API to the renderer process.
// The renderer can ONLY call these functions — nothing else.
contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: (): string => process.versions.electron,
  invoke: (channel: string, ...args: unknown[]): Promise<unknown> =>
    ipcRenderer.invoke(channel, ...args),

  // Cohort operations (Feature #3)
  listCohorts: (): Promise<unknown[]> =>
    ipcRenderer.invoke('cohort:list'),
  createCohort: (
    id: string,
    name: string,
    type: string,
    scheduleDate?: string,
    scheduleTime?: string,
    room?: string
  ): Promise<unknown> =>
    ipcRenderer.invoke('cohort:create', { id, name, type, scheduleDate, scheduleTime, room }),
  getCohort: (cohortId: string): Promise<unknown> =>
    ipcRenderer.invoke('cohort:get', cohortId),
  updateCohort: (
    id: string,
    name?: string,
    type?: string,
    scheduleDate?: string,
    scheduleTime?: string,
    room?: string
  ): Promise<unknown> =>
    ipcRenderer.invoke('cohort:update', { id, name, type, scheduleDate, scheduleTime, room }),
  deleteCohort: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('cohort:delete', id),

  // Progress tracking operations (Feature #3, Step 3.2)
  recordProgress: (cohortId: string, deckId: string, slideNumber: number): Promise<unknown> =>
    ipcRenderer.invoke('progress:record', { cohortId, deckId, slideNumber }),
  getProgress: (cohortId: string, deckId: string): Promise<unknown> =>
    ipcRenderer.invoke('progress:get', { cohortId, deckId }),
  listProgressForCohort: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('progress:list-by-cohort', cohortId),

  // Assignment operations (Feature #4, Step 4.1)
  listAssignments: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('assignment:list', cohortId),
  getAssignment: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('assignment:get', { id }),
  createAssignment: (assignment: unknown): Promise<unknown> =>
    ipcRenderer.invoke('assignment:create', assignment),
  updateAssignment: (id: string, updates: Record<string, unknown>): Promise<unknown> =>
    ipcRenderer.invoke('assignment:update', { id, ...updates }),
  deleteAssignment: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('assignment:delete', { id }),

  // Schedule operations (Feature #4, Step 4.2)
  listSchedules: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('schedule:list', cohortId),
  getSchedule: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('schedule:get', { id }),
  createSchedule: (schedule: unknown): Promise<unknown> =>
    ipcRenderer.invoke('schedule:create', schedule),
  updateSchedule: (id: string, updates: Record<string, unknown>): Promise<unknown> =>
    ipcRenderer.invoke('schedule:update', { id, ...updates }),
  deleteSchedule: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('schedule:delete', { id }),

  // Reminder operations (Feature #4, Step 4.3)
  getUpcomingAssignments: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('reminder:upcoming-assignments', cohortId),
  getScheduleToday: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('reminder:schedule-today', cohortId),

  // Timing operations (Feature #5)
  recordTimingEvent: (
    id: string,
    cohortId: string,
    deckId: string,
    slideNumber: number,
    eventType: string,
    durationMs: number
  ): Promise<unknown> =>
    ipcRenderer.invoke('timing:record', {
      id,
      cohortId,
      deckId,
      slideNumber,
      eventType,
      durationMs,
    }),
  listTimingEvents: (cohortId: string, deckId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('timing:list', { cohortId, deckId }),
  getPaceEstimate: (
    cohortId: string,
    deckId: string,
    totalSlides: number,
    currentSlide: number
  ): Promise<unknown> =>
    ipcRenderer.invoke('timing:pace-estimate', {
      cohortId,
      deckId,
      totalSlides,
      currentSlide,
    }),

  // Deck operations (Feature #5 - deck metadata)
  deckGet: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('deck:get', id),
  deckGetOrCreate: (
    id: string,
    name: string,
    totalSlides: number,
    cohortId: string,
    filePath?: string | null,
    fileType?: string | null
  ): Promise<unknown> =>
    ipcRenderer.invoke('deck:get-or-create', { id, name, totalSlides, cohortId, filePath, fileType }),
  deckUpdateTotalSlides: (
    id: string,
    totalSlides: number
  ): Promise<unknown> =>
    ipcRenderer.invoke('deck:update-total-slides', { id, totalSlides }),
  deckListByCohort: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('deck:list-by-cohort', cohortId),
  deckImportFile: (cohortId: string): Promise<unknown> =>
    ipcRenderer.invoke('deck:import-file', cohortId),
  pdfSelectFile: (): Promise<unknown> =>
    ipcRenderer.invoke('pdf:select-file'),
  pdfReadFile: (filePath: string): Promise<Uint8Array> =>
    ipcRenderer.invoke('pdf:read-file', filePath),
  pdfOpenPresentation: (
    filePath: string,
    deckId: string,
    cohortId?: string | null,
    options?: { mode?: 'single' | 'single-external' | 'dual' | 'practice'; displayId?: number }
  ): Promise<unknown> =>
    ipcRenderer.invoke('pdf:open-presentation', {
      filePath,
      deckId,
      cohortId: cohortId ?? null,
      mode: options?.mode ?? 'single',
      displayId: options?.displayId,
    }),
  listDisplays: (): Promise<unknown[]> => ipcRenderer.invoke('display:list'),
  onPdfSlideChanged: (
    callback: (payload: { cohortId: string | null; deckId: string; slideNumber: number }) => void
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { cohortId: string | null; deckId: string; slideNumber: number }
    ) => callback(payload);
    ipcRenderer.on('pdf:slide-changed', listener);
    return () => ipcRenderer.removeListener('pdf:slide-changed', listener);
  },
  onDeckDeleted: (
    callback: (payload: { deckId: string }) => void
  ): (() => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      payload: { deckId: string }
    ) => callback(payload);
    ipcRenderer.on('deck:deleted', listener);
    return () => ipcRenderer.removeListener('deck:deleted', listener);
  },
  pdfListHighlights: (cohortId: string, deckId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('pdf:list-highlights', { cohortId, deckId }),
  pdfAddHighlight: (input: {
    id: string;
    cohortId: string;
    deckId: string;
    pageNumber: number;
    color: string;
    text: string;
    rects: Array<{ x: number; y: number; w: number; h: number }>;
  }): Promise<unknown> => ipcRenderer.invoke('pdf:add-highlight', input),
  pdfDeleteHighlight: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('pdf:delete-highlight', { id }),
  deckDelete: (id: string): Promise<unknown> =>
    ipcRenderer.invoke('deck:delete', { id }),

  // Import multiple files for a cohort (no dialog)
  deckImportFiles: (
    cohortId: string,
    filePaths: string[]
  ): Promise<unknown> =>
    ipcRenderer.invoke('deck:import-files', { cohortId, filePaths }),

  // Select multiple files via dialog (returns paths)
  deckSelectFiles: (): Promise<unknown> =>
    ipcRenderer.invoke('deck:select-files'),

  // Window controls (custom title bar / frameless window)
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowUnmaximize: () => ipcRenderer.invoke('window:unmaximize'),
  windowIsMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  windowClose: () => ipcRenderer.invoke('window:close'),
});
