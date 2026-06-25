// ─────────────────────────────────────────────────────────────────────────────
// OSR perf spike — measure offscreen rendering at GRID SCALE so we can decide if
// the OSR overlay approach (POC #2) is viable as the cell substrate.
//
// Spawns N offscreen cells, runs the full pipeline (paint → transport → draw into
// N <canvas> in a real UI window), and logs fps-per-cell + total CPU% + RSS every
// 2s, then a SUMMARY, then quits. Self-measuring (reads from stdout, no GUI watch).
//
// Modes (PERF_MODE):
//   bitmap   getBitmap() raw BGRA buffer over IPC → ImageData (no PNG encode)   [default]
//   dataurl  toDataURL() PNG over IPC → Image.drawImage (the naive/slow path)
//   shared   offscreen { useSharedTexture:true } — GPU texture handle; we only
//            measure that paints fire (no GPU-interop draw), i.e. availability.
//
//   PERF_N=30  PERF_MODE=bitmap  PERF_DURATION=25  PERF_FPS=30  npm run poc:osr:perf
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow, session } = require('electron')
const path = require('path')

const N = parseInt(process.env.PERF_N || '30', 10)
const MODE = process.env.PERF_MODE || 'bitmap'
const DURATION = parseInt(process.env.PERF_DURATION || '25', 10)
const FPS = parseInt(process.env.PERF_FPS || '30', 10)
const URL = process.env.PERF_URL || 'https://en.wikipedia.org/wiki/Special:Random'
const CELL_W = 320, CELL_H = 220
const shared = MODE === 'shared'

let uiWin
let paintCount = 0
const start = Date.now()

app.disableHardwareAcceleration === undefined // (noop guard; HW accel left ON)

app.whenReady().then(async () => {
  uiWin = new BrowserWindow({
    width: 1500, height: 940, backgroundColor: '#0d0f13', title: `OSR perf — N=${N} mode=${MODE}`,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true },
  })
  uiWin.removeMenu()
  await uiWin.loadFile(path.join(__dirname, 'perf-ui.html'))
  uiWin.webContents.send('init', { n: N, w: CELL_W, h: CELL_H, mode: MODE })

  for (let i = 0; i < N; i++) {
    const ses = session.fromPartition('perf-cell-' + i)
    const cw = new BrowserWindow({
      width: CELL_W, height: CELL_H, show: false,
      webPreferences: {
        offscreen: shared ? { useSharedTexture: true } : true,
        session: ses, contextIsolation: true, nodeIntegration: false,
      },
    })
    cw.webContents.setFrameRate(FPS)
    cw.webContents.on('paint', (_e, _dirty, image) => {
      paintCount++
      if (shared) {
        // GPU texture path: we don't do GPU-interop draw here (that's the real
        // implementation work), but we MUST release the shared texture or the
        // frame pool drains. The texture is on the event (Electron 30+).
        const tex = _e.texture || (image && image.release ? image : null)
        try { tex && tex.release && tex.release() } catch (e) {}
        return // measures the raw offscreen render rate (the ceiling)
      }
      if (uiWin.isDestroyed()) return
      if (MODE === 'dataurl') {
        uiWin.webContents.send('frame', { i, url: image.toDataURL() })
      } else {
        const size = image.getSize()
        uiWin.webContents.send('frame', { i, w: size.width, h: size.height, buf: image.getBitmap() })
      }
    })
    cw.loadURL(URL)
  }

  let last = Date.now(), lastPaints = 0, peakRss = 0
  const samples = []
  const timer = setInterval(() => {
    const now = Date.now(), dt = (now - last) / 1000
    const paints = paintCount - lastPaints
    const fpsCell = paints / dt / N
    let rss = 0, cpu = 0
    for (const m of app.getAppMetrics()) { rss += m.memory.workingSetSize / 1024; cpu += m.cpu.percentCPUUsage }
    peakRss = Math.max(peakRss, rss)
    const t = Math.round((now - start) / 1000)
    console.log(`[perf] t=${t}s fps/cell=${fpsCell.toFixed(1)} aggPaints/s=${(paints / dt).toFixed(0)} cpu=${cpu.toFixed(0)}% rss=${rss.toFixed(0)}MB procs=${app.getAppMetrics().length}`)
    samples.push({ fpsCell, cpu, rss })
    last = now; lastPaints = paintCount
    if (t >= DURATION) {
      clearInterval(timer)
      const warm = samples.slice(2) // drop warm-up samples
      const avg = (k) => warm.reduce((a, s) => a + s[k], 0) / Math.max(1, warm.length)
      console.log(`[perf] SUMMARY N=${N} mode=${MODE} fps=${FPS} → avg fps/cell=${avg('fpsCell').toFixed(1)} avg cpu=${avg('cpu').toFixed(0)}% peak rss=${peakRss.toFixed(0)}MB`)
      setTimeout(() => app.quit(), 200)
    }
  }, 2000)
})

app.on('window-all-closed', () => app.quit())
