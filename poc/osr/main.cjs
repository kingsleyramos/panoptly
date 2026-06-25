// ─────────────────────────────────────────────────────────────────────────────
// POC #2 — Offscreen rendering → DOM <canvas>: the cell becomes a DOM element.
//
// What this proves:
//   • A proxied page can be rendered OFFSCREEN (never shown as a native view) and
//     its frames painted into a <canvas> in the renderer DOM.
//   • The cell is now an ordinary DOM element, so HTML overlays composite on top
//     with trivial z-index — universal, non-disruptive (same as webview), but on
//     the *supported* WebContentsView/BrowserWindow API rather than <webview>.
//   • Input is forwarded with sendInputEvent — the exact API the mirror feature
//     already uses — so the offscreen page stays interactive (move/click/scroll/type).
//
// Trade-off this surfaces: frame transport. Here we use the SIMPLE/slow path
// (toDataURL → IPC → drawImage) to keep the POC readable. Production would use
// getBitmap (raw BGRA, no PNG encode) or — on Electron 30+ — offscreen
// `{ useSharedTexture: true }` to hand the GPU texture across with no readback.
//
// Run:  npm run poc:osr     (optional real proxy: POC_PROXY=http://user:pass@host:port npm run poc:osr)
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow, session, ipcMain } = require('electron')
const path = require('path')

const PROXY = process.env.POC_PROXY || ''
const CELL_W = 860
const CELL_H = 560
const FPS = 30

let uiWin, cellWin

app.whenReady().then(async () => {
  // Per-cell isolated session + proxy, exactly like the app's cell model.
  const ses = session.fromPartition('poc-osr-cell')
  if (PROXY) {
    await ses.setProxy({ proxyRules: PROXY }).catch((e) => console.error('[poc] proxy fail:', e.message))
    console.log('[poc] cell → proxy', PROXY)
  } else {
    console.log('[poc] cell → DIRECT (set POC_PROXY to route via a proxy)')
  }

  // The visible UI window: hosts the <canvas> the cell paints into + the overlays.
  uiWin = new BrowserWindow({
    width: 1180,
    height: 820,
    backgroundColor: '#0d0f13',
    title: 'Panoptly overlay POC — Offscreen → <canvas>',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true },
  })
  uiWin.removeMenu()
  uiWin.loadFile(path.join(__dirname, 'index.html'))

  // The OFFSCREEN "cell": a real browser, never shown — we only consume its frames.
  cellWin = new BrowserWindow({
    width: CELL_W,
    height: CELL_H,
    show: false,
    webPreferences: { offscreen: true, session: ses, contextIsolation: true, nodeIntegration: false },
  })
  cellWin.webContents.setFrameRate(FPS)
  cellWin.loadURL('https://en.wikipedia.org/wiki/Special:Random')

  // Each painted frame → ship the bitmap to the UI renderer to draw into the canvas.
  cellWin.webContents.on('paint', (_e, _dirty, image) => {
    if (uiWin && !uiWin.isDestroyed()) uiWin.webContents.send('frame', image.toDataURL())
  })

  // Input forwarding — the renderer maps canvas-relative coords; we replay them
  // into the offscreen page (the same sendInputEvent the mirror feature uses).
  ipcMain.on('cell-input', (_e, ev) => {
    if (cellWin && !cellWin.isDestroyed()) cellWin.webContents.sendInputEvent(ev)
  })
  ipcMain.on('cell-reload', () => cellWin && !cellWin.isDestroyed() && cellWin.webContents.reload())
})

app.on('window-all-closed', () => app.quit())
