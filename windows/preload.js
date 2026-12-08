// Puente seguro entre la página y Windows: solo expone "guardar PDF".
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ferroxDesktop', {
  savePdf: (name, base64) => ipcRenderer.invoke('save-pdf', name, base64),
  platform: 'windows'
});
