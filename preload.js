const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('apiEscrutinio', {
  seleccionarMbox: () => ipcRenderer.invoke('dialogo:seleccionar-mbox'),
  seleccionarCarpeta: () => ipcRenderer.invoke('dialogo:seleccionar-carpeta'),
  iniciarEscrutinio: (datos) => ipcRenderer.invoke('escrutinio:iniciar', datos),
  pausarEscrutinio: () => ipcRenderer.invoke('escrutinio:pausar'),
  reanudarEscrutinio: () => ipcRenderer.invoke('escrutinio:reanudar'),
  detenerEscrutinio: () => ipcRenderer.invoke('escrutinio:detener'),
  onProgreso: (callback) => {
    const listener = (_event, mensaje) => callback(mensaje);
    ipcRenderer.on('escrutinio:progreso', listener);
    return () => ipcRenderer.removeListener('escrutinio:progreso', listener);
  },
});