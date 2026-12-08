// Puente seguro entre la página y Windows: guardar PDF y elegir la carpeta de guardado.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ferroxDesktop', {
  savePdf: (name, base64) => ipcRenderer.invoke('save-pdf', name, base64),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSettings: patch => ipcRenderer.invoke('set-settings', patch),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  openFolder: () => ipcRenderer.invoke('open-folder'),
  platform: 'windows'
});
