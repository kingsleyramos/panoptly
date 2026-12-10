// Host-page preload (contextIsolation off: throwaway PoC, host loads only local files).
const { ipcRenderer, sharedTexture } = require('electron')

window.e1ipc = {
  send: (...a) => ipcRenderer.send(...a),
  on: (ch, f) => ipcRenderer.on(ch, (_e, ...a) => f(...a)),
}

// Approach B: main imports each offscreen frame's GPU texture and sends it here.
sharedTexture?.setSharedTextureReceiver(async ({ importedSharedTexture: t }, i) => {
  const vf = t.getVideoFrame()
  window.e1h ? window.e1h.draw(i, vf) : vf.close()
  t.release()
})
