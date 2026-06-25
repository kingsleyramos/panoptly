const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('perf', {
  onInit: (cb) => ipcRenderer.on('init', (_e, d) => cb(d)),
  onFrame: (cb) => ipcRenderer.on('frame', (_e, f) => cb(f)),
})
