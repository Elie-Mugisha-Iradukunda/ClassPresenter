import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('pdfAPI', {
  navigateToSlide: (slideNumber: number) => ipcRenderer.send('pdf:navigate-to-slide', slideNumber),
  getCurrentSlide: () => ipcRenderer.invoke('pdf:get-current-slide'),
  setCurrentSlide: (slideNumber: number) => ipcRenderer.send('pdf:set-current-slide', slideNumber),
  setBlankMode: (mode: 'black' | 'white' | null) => ipcRenderer.send('pdf:set-blank-mode', mode),
  setPaused: (paused: boolean) => ipcRenderer.send('pdf:set-paused', paused),
  swapScreens: () => ipcRenderer.send('pdf:swap-screens'),
  endPresentation: () => ipcRenderer.send('pdf:end-presentation'),
  presentationClosed: () => ipcRenderer.send('pdf:presentation-closed'),
  getSlideNote: (deckId: string, pageNumber: number): Promise<string> =>
    ipcRenderer.invoke('notes:get', { deckId, pageNumber }),
  saveSlideNote: (deckId: string, pageNumber: number, content: string): Promise<boolean> =>
    ipcRenderer.invoke('notes:save', { deckId, pageNumber, content }),
  onGoToSlide: (callback: (slideNumber: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, slideNumber: number) => callback(slideNumber);
    ipcRenderer.on('pdf:go-to-slide', listener);
    return () => ipcRenderer.removeListener('pdf:go-to-slide', listener);
  },
  onBlankMode: (callback: (mode: 'black' | 'white' | null) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, mode: 'black' | 'white' | null) => callback(mode);
    ipcRenderer.on('pdf:apply-blank-mode', listener);
    return () => ipcRenderer.removeListener('pdf:apply-blank-mode', listener);
  },
});
