import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('pdfAPI', {
  navigateToSlide: (slideNumber: number) => ipcRenderer.send('pdf:navigate-to-slide', slideNumber),
  getCurrentSlide: () => ipcRenderer.invoke('pdf:get-current-slide'),
  setCurrentSlide: (slideNumber: number) => ipcRenderer.send('pdf:set-current-slide', slideNumber),
  presentationClosed: () => ipcRenderer.send('pdf:presentation-closed')
});
