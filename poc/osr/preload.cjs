const { contextBridge, ipcRenderer } = require('electron')

// Minimal bridge: frames in, input + reload out. (contextIsolation stays on.)
contextBridge.exposeInMainWorld('poc', {
  onFrame: (cb) => ipcRenderer.on('frame', (_e, dataUrl) => cb(dataUrl)),
  sendInput: (ev) => ipcRenderer.send('cell-input', ev),
  reload: () => ipcRenderer.send('cell-reload'),
})
