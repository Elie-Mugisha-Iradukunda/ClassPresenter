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
  createCohort: (id: string, name: string, type: string): Promise<unknown> =>
    ipcRenderer.invoke('cohort:create', { id, name, type }),
  getCohort: (cohortId: string): Promise<unknown> =>
    ipcRenderer.invoke('cohort:get', cohortId),

  // Progress tracking operations (Feature #3, Step 3.2)
  recordProgress: (cohortId: string, deckId: string, slideNumber: number): Promise<unknown> =>
    ipcRenderer.invoke('progress:record', { cohortId, deckId, slideNumber }),
  getProgress: (cohortId: string, deckId: string): Promise<unknown> =>
    ipcRenderer.invoke('progress:get', { cohortId, deckId }),
  listProgressForCohort: (cohortId: string): Promise<unknown[]> =>
    ipcRenderer.invoke('progress:list-by-cohort', cohortId),
});
