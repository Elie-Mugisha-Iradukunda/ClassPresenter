import { contextBridge, ipcRenderer } from 'electron';

// Expose a minimal, safe API to the renderer process.
// The renderer can ONLY call these functions — nothing else.
contextBridge.exposeInMainWorld('electronAPI', {
  getAppVersion: (): string => process.versions.electron,
  invoke: (channel: string, ...args: unknown[]): Promise<unknown> =>
    ipcRenderer.invoke(channel, ...args),
});
