const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('folioDesktop', {
  isDesktop: true,
  loadData: () => ipcRenderer.invoke('folio:load-data'),
  saveData: (payload) => ipcRenderer.invoke('folio:save-data', payload),
  exportJson: (payload) => ipcRenderer.invoke('folio:export-json', payload),
  importJson: () => ipcRenderer.invoke('folio:import-json'),
  exportCsv: (csvText) => ipcRenderer.invoke('folio:export-csv', csvText),
  revealStorage: () => ipcRenderer.invoke('folio:reveal-storage'),
  windowControl: (action) => ipcRenderer.invoke('folio:window-control', action),
  isMaximized: () => ipcRenderer.invoke('folio:is-maximized'),
  onMaximizeChange: (callback) => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('folio:window-maximized', listener);
    return () => ipcRenderer.removeListener('folio:window-maximized', listener);
  },
});
