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
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
