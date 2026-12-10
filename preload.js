const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    getData: () => ipcRenderer.invoke('get-data'),
    saveData: (data) => ipcRenderer.invoke('save-data', data),
    createNotebook: (notebook) => ipcRenderer.invoke('create-notebook', notebook),
    updateNotebook: (notebookId, updates) => ipcRenderer.invoke('update-notebook', notebookId, updates),
    deleteNotebook: (notebookId) => ipcRenderer.invoke('delete-notebook', notebookId),
    createSection: (section) => ipcRenderer.invoke('create-section', section),
    onDataChanged: (callback) => ipcRenderer.on('data-changed', (event, data) => callback(data))
});

// Made with Bob
