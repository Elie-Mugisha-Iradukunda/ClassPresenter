export interface ElectronAPI {
  getAppVersion: () => string;
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
  listCohorts: () => Promise<Array<{
    id: string;
    name: string;
    type: string;
    created_at: string;
    updated_at: string;
  }>>;
  createCohort: (id: string, name: string, type: string) => Promise<{
    id: string;
    name: string;
    type: string;
    changes: number;
  }>;
  getCohort: (cohortId: string) => Promise<{
    id: string;
    name: string;
    type: string;
    created_at: string;
    updated_at: string;
  } | null>;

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
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
