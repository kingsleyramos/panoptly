// ─────────────────────────────────────────────────────────────────────────────
// E1 engine proof (throwaway). One harness, three ways to draw a grid of proxied cells:
//   webview — A: <webview partition=…> per cell, drawn by the host page's compositor.
//   osr     — B: hidden offscreen BrowserWindow per cell (useSharedTexture); each GPU frame is
//             imported in main, sent to the host renderer and drawn into a <canvas>.
//   wcv     — baseline only: today's native WebContentsView per cell (memory/CPU comparison).
// Every cell gets its own persistent partition and proxy, all offline:
//   http-auth   → auth gate (407 + Basic) → tagging proxy → content server
//   socks5-auth → in-app relay (no-auth) → SOCKS5 server (user/pass) → content server
//   http        → tagging proxy → content server
// `--auto` runs every ADR 0001 measure and writes poc/e1/results/<mode>-<cells>.json.
// ─────────────────────────────────────────────────────────────────────────────
const { app, BrowserWindow, WebContentsView, session, ipcMain, sharedTexture, screen } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const http = require('node:http')
const { execFile } = require('node:child_process')
const { startTaggingProxy, startContentServer } = require('./out/servers.cjs')
const { startAuthGate, startSocks5Server, startSocks5Relay } = require('./proxies.cjs')

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d
const MODE = arg('mode', 'webview')
const N = Number(arg('cells', 30))
const AUTO = process.argv.includes('--auto')
const W = 1280, H = 800, COLS = 6
const OUT = app.isPackaged ? path.join(os.tmpdir(), 'e1-results') : path.join(__dirname, 'results')
const CLIP = path.join(os.tmpdir(), 'e1-clip.webm')
const HTTP_CRED = ['e1user', 'e1pass']
const SOCKS_CRED = ['e1socks', 's0cks!']
const KINDS = ['http-auth', 'socks5-auth', 'http']

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'e1-ud-')))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const sum = (a) => a.reduce((x, y) => x + y, 0)
const round = (x, d = 1) => +Number(x).toFixed(d)
const withTimeout = (p, ms) => Promise.race([p, sleep(ms).then(() => { throw new Error('timeout') })])
async function waitFor(f, ms) {
  const end = Date.now() + ms
  while (Date.now() < end) { if (await f()) return true; await sleep(100) }
  return false
}

let win, net, cells
const cellWc = [], loaded = [], loadCount = [], logins = [], gone = [], failed = []
const sesIndex = new Map()
const host = (js) => win.webContents.executeJavaScript(js)

// Injected into every cell page: input probes, an on-demand rAF/paint heartbeat, and a video.
const INJECT = `(() => { if (window.__e1) return true
  document.documentElement.style.background = '#fff'
  const e = window.__e1 = { down: null, move: null, clicks: [], raf: 0, rafOn: false, mark: 0 }
  addEventListener('mousedown', (ev) => { e.down = { x: ev.clientX, y: ev.clientY, t: Date.now() } }, true)
  addEventListener('mousemove', (ev) => { e.move = { x: ev.clientX, y: ev.clientY } }, true)
  addEventListener('click', () => e.clicks.push(Date.now()), true)
  const dot = document.createElement('div'); dot.style.cssText = 'position:fixed;right:0;top:0;width:4px;height:4px'; document.body.append(dot)
  e.startRaf = () => { e.raf = 0; e.rafOn = true; const f = () => { if (!e.rafOn) return; e.raf++; dot.style.background = e.raf % 2 ? '#fff' : '#fefefe'; requestAnimationFrame(f) }; requestAnimationFrame(f) }
  e.stopRaf = () => { e.rafOn = false; return e.raf }
  e.video = (src) => { const v = document.createElement('video'); Object.assign(v, { src, muted: true, loop: true, autoplay: true, playsInline: true })
    v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:5'
    v.onended = () => { v.currentTime = 0; v.play() }; document.body.append(v); return v.play().then(() => true, () => false) }
  e.vstats = () => { const v = document.querySelector('video'); if (!v) return null; const q = v.getVideoPlaybackQuality(); return { total: q.totalVideoFrames, dropped: q.droppedVideoFrames } }
  return true })()`

// ── network ──────────────────────────────────────────────────────────────────
async function makeClip() {
  if (fs.existsSync(CLIP)) return fs.readFileSync(CLIP)
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await w.loadURL('data:text/html,<canvas width=640 height=360></canvas>')
  const b64 = await w.webContents.executeJavaScript(`new Promise((res) => {
    const c = document.querySelector('canvas'), x = c.getContext('2d'); let t = 0
    const id = setInterval(() => { t++
      x.fillStyle = 'hsl(' + (t * 7 % 360) + ',70%,45%)'; x.fillRect(0, 0, 640, 360)
      for (let k = 0; k < 40; k++) { x.fillStyle = 'hsl(' + ((t + k) * 13 % 360) + ',80%,60%)'; x.fillRect((k * 53 + t * 11) % 640, (k * 37 + t * 5) % 360, 40, 40) }
      x.fillStyle = '#fff'; x.font = '64px sans-serif'; x.fillText('E1 ' + t, 40 + (t * 9) % 400, 200) }, 33)
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 1500000 })
    const parts = []; rec.ondataavailable = (e) => parts.push(e.data)
    rec.onstop = async () => { clearInterval(id); const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''
      for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); res(btoa(s)) }
    rec.start(); setTimeout(() => rec.stop(), 6000) })`)
  w.destroy()
  fs.writeFileSync(CLIP, Buffer.from(b64, 'base64'))
  return fs.readFileSync(CLIP)
}

async function startNet() {
  const clip = await makeClip()
  const content = await startContentServer()
  const tagging = await startTaggingProxy('ok')
  const gate = await startAuthGate({ user: HTTP_CRED[0], pass: HTTP_CRED[1], upstreamPort: tagging.port })
  const socks = await startSocks5Server({ user: SOCKS_CRED[0], pass: SOCKS_CRED[1] })
  const relay = await startSocks5Relay({ upstreamPort: socks.port, user: SOCKS_CRED[0], pass: SOCKS_CRED[1] })
  const media = http.createServer((_q, s) => { s.writeHead(200, { 'Content-Type': 'video/webm', 'Content-Length': clip.length }); s.end(clip) })
  await new Promise((r) => media.listen(0, '127.0.0.1', r))
  return { content, tagging, gate, socks, relay, mediaUrl: `http://127.0.0.1:${media.address().port}/clip.webm` }
}

const proxyRulesFor = (kind) => ({
  'http-auth': `http://127.0.0.1:${net.gate.port}`,
  'socks5-auth': `socks5://127.0.0.1:${net.relay.port}`,
  http: `http://127.0.0.1:${net.tagging.port}`,
})[kind]

// ── cell tracking (shared by every mode) ─────────────────────────────────────
app.on('web-contents-created', (_e, wc) => {
  const i = sesIndex.get(wc.session.storagePath)
  if (i === undefined) return
  cellWc[i] = wc
  wc.on('did-finish-load', async () => {
    await wc.executeJavaScript(INJECT).catch(() => {})
    loadCount[i] = (loadCount[i] || 0) + 1
    loaded[i] = wc.getTitle() === 'panoptly-test'
  })
  wc.on('did-fail-load', (_ev, code, desc) => { failed[i] = `${code} ${desc}` })
  wc.on('render-process-gone', (_ev, d) => { gone[i] = d.reason; loaded[i] = false })
})

app.on('login', (event, wc, _details, authInfo, callback) => {
  if (!authInfo.isProxy) return
  const i = sesIndex.get(wc?.session?.storagePath)
  if (i === undefined) return
  event.preventDefault()
  logins[i] = (logins[i] || 0) + 1
  callback(...HTTP_CRED)
})

// ── approach B: offscreen windows + shared textures ──────────────────────────
const osr = { paints: [], drops: [], sendErr: 0, inflight: 0, maxInflight: 0, busy: [], pending: [], hold: -1, held: [] }
const osrWins = []

async function onPaint(i, tex) {
  if (!tex) return
  osr.paints[i] = (osr.paints[i] || 0) + 1
  if (i === osr.hold) { osr.held.push(tex); return } // pool probe: never release this cell's frames
  if (osr.busy[i]) { tex.release(); osr.drops[i] = (osr.drops[i] || 0) + 1; osr.pending[i] = true; return }
  osr.busy[i] = true
  osr.inflight++; osr.maxInflight = Math.max(osr.maxInflight, osr.inflight)
  const imported = sharedTexture.importSharedTexture({
    textureInfo: tex.textureInfo,
    allReferencesReleased: () => { tex.release(); osr.inflight-- },
  })
  try { await sharedTexture.sendSharedTexture({ frame: win.webContents.mainFrame, importedSharedTexture: imported }, i) }
  catch { osr.sendErr++ }
  imported.release()
  osr.busy[i] = false
  // A frame dropped while busy may have been the last one: ask for a fresh paint.
  if (osr.pending[i]) { osr.pending[i] = false; osrWins[i]?.webContents.invalidate() }
}

function createOsr(c) {
  const w = new BrowserWindow({
    show: false, width: W, height: H, useContentSize: true,
    webPreferences: { partition: c.partition, offscreen: { useSharedTexture: true }, backgroundThrottling: false },
  })
  w.webContents.setFrameRate(60)
  w.webContents.on('paint', (e) => onPaint(c.i, e.texture))
  w.webContents.on('cursor-changed', (_e, type) => win.webContents.send('cursor', c.i, type))
  w.loadURL(c.url)
  osrWins[c.i] = w
}

ipcMain.on('input', (_e, targets, ev) => { for (const j of targets) cellWc[j]?.sendInputEvent(ev) })
ipcMain.on('crash', (_e, i) => cellWc[i]?.forcefullyCrashRenderer())

// ── baseline: native WebContentsView per cell ────────────────────────────────
async function createWcvs() {
  const rects = await host('e1h.rects()')
  const s = await host('e1h.scale()')
  for (const c of cells) {
    const v = new WebContentsView({ webPreferences: { partition: c.partition, zoomFactor: s } })
    win.contentView.addChildView(v)
    const r = rects[c.i]
    v.setBounds({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) })
    v.webContents.loadURL(c.url)
  }
}

// ── measurement helpers ──────────────────────────────────────────────────────
function ps(script, timeoutMs = 60000) {
  return new Promise((res) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script],
    { maxBuffer: 64 << 20, timeout: timeoutMs, windowsHide: true }, (_err, out) => res(String(out || ''))))
}

// CPU from OS process times (unambiguous: core-seconds per wall-second), per PID.
async function procTimes(pids) {
  const out = await ps(`[DateTimeOffset]::Now.ToUnixTimeMilliseconds(); Get-Process -Id ${pids.join(',')} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Id) $($_.TotalProcessorTime.TotalMilliseconds)" }`)
  const [t, ...rows] = out.trim().split(/\r?\n/)
  return { t: Number(t), ms: Object.fromEntries(rows.map((r) => r.trim().split(' ').map(Number))) }
}

// GPU engine utilisation + GPU memory from Windows performance counters, summed over our PIDs.
async function gpuCounters(seconds, pids) {
  const out = await ps(`$ErrorActionPreference='SilentlyContinue'; (Get-Counter -Counter '\\GPU Engine(*)\\Utilization Percentage','\\GPU Process Memory(*)\\Shared Usage','\\GPU Process Memory(*)\\Dedicated Usage' -SampleInterval 1 -MaxSamples ${seconds}).CounterSamples | Where-Object { $_.CookedValue -gt 0 } | ForEach-Object { $_.Path + '|' + $_.CookedValue }`, (seconds + 60) * 1000)
  const mine = new Set(pids.map(String))
  const acc = {}
  for (const line of out.split(/\r?\n/)) {
    const [p, v] = line.toLowerCase().split('|')
    const pid = p?.match(/pid_(\d+)_/)?.[1]
    if (!pid || !mine.has(pid)) continue
    const key = p.includes('utilization') ? `engine_${p.match(/engtype_([a-z0-9 ]+)\)/)?.[1] || 'other'}` : p.includes('shared usage') ? 'sharedMB' : 'dedicatedMB'
    acc[key] = (acc[key] || 0) + Number(v)
  }
  const r = {}
  for (const [k, v] of Object.entries(acc)) r[k.replace(' ', '')] = k.endsWith('MB') ? round(v / seconds / 2 ** 20) : round(v / seconds)
  return r
}

function categorise() {
  const cellPids = new Set(cellWc.map((wc) => { try { return wc.getOSProcessId() } catch { return 0 } }))
  const hostPid = win.webContents.getOSProcessId()
  return (p) => (cellPids.has(p.pid) ? 'cellRenderers' : p.pid === hostPid ? 'hostRenderer' : p.type === 'GPU' ? 'gpu' : p.type === 'Browser' ? 'browser' : 'other')
}

function memoryReport() {
  const m = app.getAppMetrics()
  const cat = categorise()
  const by = {}
  for (const p of m) {
    const k = cat(p)
    by[k] ??= { count: 0, workingSetMB: 0, privateMB: 0 }
    by[k].count++
    by[k].workingSetMB += p.memory.workingSetSize / 1024
    by[k].privateMB += (p.memory.privateBytes || 0) / 1024
  }
  for (const v of Object.values(by)) { v.workingSetMB = round(v.workingSetMB, 0); v.privateMB = round(v.privateMB, 0) }
  const ws = sum(m.map((p) => p.memory.workingSetSize)) / 1024
  const pr = sum(m.map((p) => p.memory.privateBytes || 0)) / 1024
  const distinctCellProcs = new Set(cellWc.map((wc) => wc.getOSProcessId())).size
  return { processes: m.length, distinctCellProcesses: distinctCellProcs, workingSetMB: round(ws, 0), privateMB: round(pr, 0), perCellPrivateMB: round((by.cellRenderers?.privateMB || 0) / N, 0), by }
}

async function vstatsAll() {
  return Promise.all(cellWc.map((wc) => wc.executeJavaScript('__e1.vstats()').catch(() => null)))
}

async function sampleUsage(ms, withVideo) {
  const metrics = app.getAppMetrics()
  const pids = metrics.map((p) => p.pid)
  const cat = categorise()
  const kind = Object.fromEntries(metrics.map((p) => [p.pid, cat(p)]))
  const paints0 = osr.paints.slice(), drawn0 = MODE === 'osr' ? await host('e1h.drawn()') : []
  const v0 = withVideo ? await vstatsAll() : null
  const t0 = await procTimes(pids)
  const gpuP = gpuCounters(Math.round(ms / 1000), pids)
  await sleep(ms)
  const t1 = await procTimes(pids)
  const v1 = withVideo ? await vstatsAll() : null
  const secs = (t1.t - t0.t) / 1000
  const cpuBy = {}
  for (const pid of pids) {
    const d = (t1.ms[pid] ?? 0) - (t0.ms[pid] ?? 0)
    cpuBy[kind[pid]] = (cpuBy[kind[pid]] || 0) + Math.max(0, d) / 10 / secs // % of one core
  }
  for (const k in cpuBy) cpuBy[k] = round(cpuBy[k])
  const coresPct = sum(Object.values(cpuBy))
  const r = { seconds: round(secs), cpuPctOfOneCore: round(coresPct), cpuPctOfMachine: round(coresPct / os.cpus().length), cpuBy, gpu: await gpuP, memory: memoryReport() }
  if (MODE === 'osr') {
    const drawn1 = await host('e1h.drawn()')
    const fps = cells.map((c) => ((osr.paints[c.i] || 0) - (paints0[c.i] || 0)) / secs)
    const dfps = cells.map((c) => (drawn1[c.i] - drawn0[c.i]) / secs)
    r.osr = { paintFpsAvg: round(sum(fps) / N), paintFpsMin: round(Math.min(...fps)), drawnFpsAvg: round(sum(dfps) / N), drawnFpsMin: round(Math.min(...dfps)), droppedFrames: sum(osr.drops.filter(Boolean)), sendErrors: osr.sendErr, maxInflight: osr.maxInflight }
  }
  if (withVideo) {
    const dec = cells.map((c) => (v1[c.i] && v0[c.i] ? (v1[c.i].total - v0[c.i].total) / secs : 0))
    const drop = cells.map((c) => (v1[c.i] && v0[c.i] ? v1[c.i].dropped - v0[c.i].dropped : 0))
    r.video = { decodedFpsAvg: round(sum(dec) / N), decodedFpsMin: round(Math.min(...dec)), droppedFrames: sum(drop), playing: dec.filter((x) => x > 5).length }
  }
  return r
}

// Pixel checks on a host screenshot. toBitmap() is BGRA; sample every 3 DIP inside a region.
function classify(img, rg, test) {
  const { width, height } = img.getSize()
  const bmp = img.toBitmap()
  const sf = Math.sqrt(bmp.length / 4 / (width * height)), bw = Math.round(width * sf)
  let hit = 0, n = 0
  for (let y = Math.max(0, rg.y); y < Math.min(height, rg.y + rg.height); y += 3) {
    for (let x = Math.max(0, rg.x); x < Math.min(width, rg.x + rg.width); x += 3) {
      const o = (Math.floor(y * sf) * bw + Math.floor(x * sf)) * 4
      n++; if (test(bmp[o + 2], bmp[o + 1], bmp[o])) hit++
    }
  }
  return { hit, n, ratio: n ? round(hit / n, 4) : 0 }
}
const isMagenta = (r, g, b) => r > 248 && b > 248 && g < 8 // pure #ff00ff only; video frames never hit it
const near = (c) => (r, g, b) => Math.abs(r - c[0]) < 28 && Math.abs(g - c[1]) < 28 && Math.abs(b - c[2]) < 28
const YELLOW = [0xf0, 0xc0, 0x20], TEAL = [0x00, 0xc0, 0xa0], STRIP = [0x12, 0x34, 0x56]
const inset = (r, d) => ({ x: Math.round(r.x + d), y: Math.round(r.y + d), width: Math.round(r.width - 2 * d), height: Math.round(r.height - 2 * d) })
function savePng(name, img) {
  fs.mkdirSync(OUT, { recursive: true })
  fs.writeFileSync(path.join(OUT, `${MODE}-${N}-${name}.png`), img.resize({ width: Math.round(img.getSize().width / 2) }).toPNG())
}

// Real browser-side input routing (hit-testing through the host page) via CDP on the host.
async function cdp(method, params) {
  if (!win.webContents.debugger.isAttached()) win.webContents.debugger.attach('1.3')
  return win.webContents.debugger.sendCommand(method, params)
}
const mouse = (type, x, y, o = {}) => cdp('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...o })
// Rounded to whole host pixels, as a real mouse would land.
async function hostMove(x, y) { await mouse('mouseMoved', Math.round(x), Math.round(y), { button: 'none', clickCount: 0 }) }
async function hostClick(x, y) { x = Math.round(x); y = Math.round(y); await hostMove(x, y); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y) }
const resetDown = (i) => cellWc[i]?.executeJavaScript('__e1.down = null; __e1.move = null')
const getDown = (i) => (cellWc[i] ? cellWc[i].executeJavaScript('__e1.down') : null)

// ── the tests ────────────────────────────────────────────────────────────────
function proxyReport() {
  const seen = (i) => net.tagging.requests.some((r) => new RegExp(`/cell${i}$`).test(r.url))
  const rows = cells.map((c) => {
    const via = seen(c.i)
    const ok = loaded[c.i] && (c.kind === 'http-auth' ? via && logins[c.i] >= 1 : c.kind === 'http' ? via && !logins[c.i] : !via)
    return { i: c.i, kind: c.kind, loaded: !!loaded[c.i], logins: logins[c.i] || 0, viaTaggingProxy: via, ok: !!ok, failed: failed[c.i] }
  })
  const byKind = Object.fromEntries(KINDS.map((k) => [k, `${rows.filter((r) => r.kind === k && r.ok).length}/${rows.filter((r) => r.kind === k).length}`]))
  return { byKind, gate: net.gate.stats, socksServer: net.socks.stats, relay: net.relay.stats, failures: rows.filter((r) => !r.ok) }
}

async function inputTests() {
  await host('e1h.fitMode()'); await sleep(300)
  const scale = await host('e1h.scale()')
  const sample = [...new Set([0, 7, 14, 21, N - 1])].filter((i) => i < N)
  const pts = [[100, 100], [640, 400], [1180, 700], [333, 555]]
  const errs = []
  let hoverOk = 0, clickOk = 0
  for (const i of sample) {
    for (const [px, py] of pts) {
      await resetDown(i)
      const h = await host(`e1h.hostPoint(${i}, ${px}, ${py})`)
      await hostClick(h.x, h.y); await sleep(60)
      const d = await getDown(i)
      errs.push(d ? Math.hypot(d.x - px, d.y - py) : Infinity)
    }
    const b = await cellWc[i].executeJavaScript('(() => { const r = document.getElementById("btn").getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()')
    await cellWc[i].executeJavaScript('document.getElementById("out").textContent = "idle"')
    const hb = await host(`e1h.hostPoint(${i}, ${b.x}, ${b.y})`)
    await hostMove(hb.x, hb.y); await sleep(120)
    if (await cellWc[i].executeJavaScript('document.getElementById("btn").matches(":hover")')) hoverOk++
    await hostClick(hb.x, hb.y); await sleep(120)
    if ((await cellWc[i].executeJavaScript('document.getElementById("out").textContent')) === 'clicked') clickOk++
  }
  await hostMove(5, 5)
  const fin = errs.filter(Number.isFinite)
  return {
    scale: round(scale, 3), cellsSampled: sample.length, clicks: errs.length, delivered: fin.length,
    meanErrorPagePx: round(sum(fin) / (fin.length || 1), 2), maxErrorPagePx: round(Math.max(0, ...fin), 2),
    oneHostPxInPagePx: round(1 / scale, 2), hoverOnButton: `${hoverOk}/${sample.length}`, clickButton: `${clickOk}/${sample.length}`,
  }
}

async function overlayTests() {
  await host('e1h.fitMode()'); await sleep(300)
  await Promise.all(cellWc.map((wc) => wc.executeJavaScript('__e1.startRaf()')))
  const box = await host('e1h.modal(true)')
  const drawn0 = MODE === 'osr' ? await host('e1h.drawn()') : null
  await sleep(1500)
  const img = await win.webContents.capturePage()
  savePng('modal', img)
  const raf = await Promise.all(cellWc.map((wc) => wc.executeJavaScript('__e1.raf')))
  const drawn1 = MODE === 'osr' ? await host('e1h.drawn()') : null
  const vpR = await host('e1h.vpRect()')
  const cx = box.x + box.width / 2, cy = box.y + 40
  const under = await host(`e1h.cellAt(${cx}, ${cy})`)
  await resetDown(under)
  const mc0 = await host('e1h.modalClicks')
  await hostClick(cx, cy); await sleep(150)
  const modal = {
    modalPixels: classify(img, inset(box, 50), near(YELLOW)).ratio,
    holesInGrid: classify(img, vpR, isMagenta).ratio,
    modalGotClick: (await host('e1h.modalClicks')) > mc0,
    cellUnderModalGotClick: !!(await getDown(under)),
    cellsStillAnimating: raf.filter((x) => x > 0).length + `/${N}`,
    minCellRafFps: round(Math.min(...raf) / 1.5),
  }
  if (drawn1) modal.minCellDrawnFpsUnderModal = round(Math.min(...cells.map((c) => drawn1[c.i] - drawn0[c.i])) / 1.5)
  await host('e1h.modal(false)')

  // Tooltip drawn over a cell; it is pointer-events:none, so a click on it must reach the cell.
  const ti = Math.min(8, N - 1)
  const cr = (await host('e1h.rects()'))[ti]
  const tr = await host(`e1h.tip(${cr.left + 10}, ${cr.top + cr.height / 2})`)
  await sleep(500)
  const timg = await win.webContents.capturePage()
  savePng('tooltip', timg)
  await resetDown(ti)
  await hostClick(tr.x + tr.width / 2, tr.y + tr.height / 2); await sleep(150)
  const tip = { tooltipPixels: classify(timg, inset(tr, 6), near(TEAL)).ratio, clickThroughReachedCell: !!(await getDown(ti)) }
  await host('e1h.tip(null)')
  await Promise.all(cellWc.map((wc) => wc.executeJavaScript('__e1.stopRaf()')))
  return { modal, tooltip: tip }
}

async function clipTests() {
  const s = await host('e1h.clipSetup()')
  await sleep(600)
  const img = await win.webContents.capturePage()
  savePng('clip', img)
  const xr = { x: Math.round(s.rect.left), width: Math.round(Math.min(s.rect.width, s.vp.width - s.rect.left)) }
  const stripRegion = { ...xr, y: Math.round(s.strip.top) + 2, height: Math.round(s.strip.height) - 4 }
  const visTop = Math.max(s.rect.top, s.vp.y), visBot = s.vp.y + s.vp.height
  const py = ((visTop + visBot) / 2 - s.rect.top) * 800 / s.rect.height
  await resetDown(s.i)
  const h = await host(`e1h.hostPoint(${s.i}, 640, ${py})`)
  await hostClick(h.x, h.y); await sleep(120)
  const dVis = await getDown(s.i)
  await resetDown(s.i)
  const sc0 = await host('e1h.stripClicks')
  await hostClick(s.rect.left + s.rect.width / 2, s.strip.top + s.strip.height / 2); await sleep(120)
  const r = {
    cell: s.i, visibleFraction: round((visBot - visTop) / s.rect.height, 2),
    stripStaysClean: classify(img, stripRegion, near(STRIP)).ratio,
    visiblePartClick: dVis ? { ok: Math.hypot(dVis.x - 640, dVis.y - py) < 6, errPagePx: round(Math.hypot(dVis.x - 640, dVis.y - py), 1) } : { ok: false },
    clickOnClippedPartWentToApp: (await host('e1h.stripClicks')) > sc0,
    clickOnClippedPartLeakedToCell: !!(await getDown(s.i)),
  }
  await host('e1h.fitMode()')
  return r
}

async function reparentTest() {
  const i = Math.min(2, N - 1)
  const id0 = cellWc[i].id
  await cellWc[i].executeJavaScript('__e1.mark = 42')
  await host(`e1h.reorderCss(${i}, -1)`); await sleep(1500)
  const cssOrder = cellWc[i].id === id0 && (await cellWc[i].executeJavaScript('__e1.mark').catch(() => null)) === 42
  await host(`e1h.reorderCss(${i}, 0)`)
  const lc = loadCount[i]
  await host(`e1h.reparent(${i})`); await sleep(2500)
  const domMove = {
    sameWebContents: cellWc[i].id === id0,
    reloaded: loadCount[i] > lc,
    stateKept: (await cellWc[i].executeJavaScript('window.__e1 && __e1.mark').catch(() => null)) === 42,
  }
  await host(`e1h.restore(${i})`); await sleep(1500)
  await waitFor(() => loaded[i], 20000)
  return { cssOrderKeepsCell: cssOrder, domMove }
}

async function resizeTests() {
  await host('e1h.fitMode()')
  const b0 = win.getBounds()
  const vpHoles = async (img) => classify(img, await host('e1h.vpRect()'), isMagenta)
  await host('e1h.startFrames()')
  for (let k = 0; k < 120; k++) {
    const w = Math.round(b0.width - 350 + 350 * Math.cos((k / 120) * 4 * Math.PI))
    win.setBounds({ ...b0, width: w, height: Math.round(b0.height - 200 + 200 * Math.cos((k / 120) * 4 * Math.PI)) })
    await sleep(16)
  }
  const resizeFrames = await host('e1h.stopFrames()')
  let worst = 0, holeFrames = 0, worstPx = 0
  for (let k = 0; k < 16; k++) {
    win.setBounds({ ...b0, width: b0.width - (k % 2 ? 300 : 40) - k * 7, height: b0.height - (k % 2 ? 150 : 20) })
    const h = await vpHoles(await win.webContents.capturePage())
    worst = Math.max(worst, h.ratio); worstPx = Math.max(worstPx, h.hit); if (h.hit > 0) holeFrames++
  }
  win.setBounds(b0); await sleep(400)
  // Whole-grid zoom animation (scale 1x → 1.8x → 1x of fit).
  await host('e1h.startFrames()')
  const anim = host('e1h.animateZoom(2000)')
  let zWorst = 0, zHoleFrames = 0, zShots = 0, zPx = 0
  while (zShots < 10) {
    const h = await vpHoles(await win.webContents.capturePage())
    zWorst = Math.max(zWorst, h.ratio); zPx = Math.max(zPx, h.hit); if (h.hit > 0) zHoleFrames++; zShots++
  }
  await anim
  const zoomFrames = await host('e1h.stopFrames()')
  return {
    windowResize: { ...resizeFrames, flickerFramesWithHoles: `${holeFrames}/16`, worstHoleRatio: worst, worstHolePx: worstPx },
    gridZoom: { ...zoomFrames, flickerFramesWithHoles: `${zHoleFrames}/${zShots}`, worstHoleRatio: zWorst, worstHolePx: zPx },
  }
}

async function broadcastTests() {
  const f = cellWc.slice(1)
  const btn = await f[0].executeJavaScript('(() => { const r = document.getElementById("btn").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) } })()')
  await Promise.all(f.map((wc) => wc.executeJavaScript('__e1.clicks = []; document.getElementById("out").textContent = "idle"; document.getElementById("field").value = ""; scrollTo(0, 0)')))
  const t0 = Date.now()
  for (const wc of f) {
    wc.sendInputEvent({ type: 'mouseDown', ...btn, button: 'left', clickCount: 1 })
    wc.sendInputEvent({ type: 'mouseUp', ...btn, button: 'left', clickCount: 1 })
  }
  const fanOutMs = Date.now() - t0
  await sleep(1500)
  const ts = await Promise.all(f.map((wc) => wc.executeJavaScript('__e1.clicks[0] || null')))
  const lat = ts.filter(Boolean).map((t) => t - t0).sort((a, b) => a - b)
  const clicked = (await Promise.all(f.map((wc) => wc.executeJavaScript('document.getElementById("out").textContent')))).filter((x) => x === 'clicked').length
  // Typing: click the field in every follower, then send the same keystrokes.
  const fld = await f[0].executeJavaScript('(() => { const r = document.getElementById("field").getBoundingClientRect(); return { x: Math.round(r.x + 5), y: Math.round(r.y + r.height / 2) } })()')
  for (const wc of f) { wc.sendInputEvent({ type: 'mouseDown', ...fld, button: 'left', clickCount: 1 }); wc.sendInputEvent({ type: 'mouseUp', ...fld, button: 'left', clickCount: 1 }) }
  await sleep(200)
  for (const ch of 'hello') for (const wc of f) for (const type of ['keyDown', 'char', 'keyUp']) wc.sendInputEvent({ type, keyCode: ch })
  await sleep(500)
  const typed = (await Promise.all(f.map((wc) => wc.executeJavaScript('document.getElementById("field").value')))).filter((v) => v === 'hello').length
  for (const wc of f) wc.sendInputEvent({ type: 'mouseWheel', x: 640, y: 400, deltaX: 0, deltaY: -600, canScroll: true })
  await sleep(800)
  const scrolled = (await Promise.all(f.map((wc) => wc.executeJavaScript('scrollY')))).filter((y) => y > 0).length
  const q = (p) => lat[Math.min(lat.length - 1, Math.floor(p * lat.length))]
  return { followers: f.length, fanOutMs, clickLatencyMs: { p50: q(0.5), p95: q(0.95), max: lat.at(-1) }, clicked, typedHello: typed, scrolled }
}

async function startVideo() {
  const ok = await Promise.all(cellWc.map((wc) => wc.executeJavaScript(`__e1.video(${JSON.stringify(net.mediaUrl)})`).catch(() => false)))
  return ok.filter(Boolean).length
}

// Pool probe: stop releasing one cell's textures and watch whether it (and only it) starves.
async function texturePoolProbe() {
  const k = 0
  const p0 = osr.paints.slice()
  osr.hold = k; osr.held = []
  await sleep(3000)
  const heldFrames = osr.held.length, p1 = osr.paints.slice()
  osr.hold = -1
  for (const t of osr.held) t.release()
  osr.held = []
  await sleep(1500)
  const p2 = osr.paints.slice()
  const others = cells.filter((c) => c.i !== k).map((c) => ((p1[c.i] || 0) - (p0[c.i] || 0)) / 3)
  return {
    framesDeliveredBeforeStarving: heldFrames, // = size of that cell's frame pool
    heldCellFpsAfterPool: round(((p1[k] || 0) - (p0[k] || 0) - heldFrames) / 3),
    otherCellsMinFpsDuringHold: round(Math.min(...others)),
    heldCellRecoveredFps: round(((p2[k] || 0) - (p1[k] || 0)) / 1.5),
  }
}

async function crashTest() {
  const k = Math.min(7, N - 1)
  const wc = cellWc[k]
  const pid = wc.getOSProcessId()
  const sharing = cellWc.filter((w, j) => j !== k && w.getOSProcessId() === pid).length
  gone[k] = null
  wc.forcefullyCrashRenderer()
  const noticed = await waitFor(() => gone[k], 5000)
  await sleep(500)
  const alive = await Promise.all(cellWc.map((w, j) => (j === k ? null : withTimeout(w.executeJavaScript('1 + 1'), 3000).then((v) => v === 2, () => false))))
  const hostAlive = await withTimeout(host('1 + 1'), 3000).then((v) => v === 2, () => false)
  const img = await win.webContents.capturePage()
  savePng('crash', img)
  if (MODE === 'webview') await host(`e1h.reloadCell(${k})`)
  else cellWc[k].reload()
  const recovered = await waitFor(() => loaded[k], 20000)
  return { crashedCell: k, reasonReported: noticed ? gone[k] : null, cellsSharingItsProcess: sharing, otherCellsAlive: `${alive.filter((x) => x === true).length}/${N - 1}`, hostAlive, reloadedAfterCrash: recovered }
}

async function auto() {
  const R = partial = {
    mode: MODE, cells: N, viewport: `${W}x${H}`, date: new Date().toISOString(),
    electron: process.versions.electron, chrome: process.versions.chrome,
    machine: { os: `${os.type()} ${os.release()}`, cpu: os.cpus()[0].model.trim(), cores: os.cpus().length, ramGB: Math.round(os.totalmem() / 2 ** 30), gpu: (await app.getGPUInfo('basic')).gpuDevice?.find((d) => d.active)?.deviceString, displayScale: screen.getPrimaryDisplay().scaleFactor },
  }
  const log = (k) => console.log(`[e1] ${k} done`)
  const t0 = Date.now()
  const all = await waitFor(() => loaded.filter(Boolean).length === N, 120000)
  R.loadAllMs = Date.now() - t0
  R.allLoaded = all ? true : `${loaded.filter(Boolean).length}/${N}`
  await sleep(5000)
  R.proxy = proxyReport(); log('proxy')
  R.idle = await sampleUsage(15000, false); log('idle')
  if (MODE !== 'wcv') {
    R.input = await inputTests(); log('input')
    R.overlay = await overlayTests(); log('overlay')
    R.clip = await clipTests(); log('clip')
    R.reparent = await reparentTest(); log('reparent')
    R.resizeIdle = await resizeTests(); log('resize idle')
    R.broadcast = await broadcastTests(); log('broadcast')
  }
  R.videosStarted = await startVideo()
  await sleep(5000)
  R.video = await sampleUsage(15000, true); log('video')
  if (MODE !== 'wcv') { R.resizeVideo = await resizeTests(); log('resize video') }
  if (MODE === 'osr') { R.texturePool = await texturePoolProbe(); log('pool') }
  R.crash = await crashTest(); log('crash')
  save(R)
  app.exit(0)
}
let partial = {}
function save(R) {
  fs.mkdirSync(OUT, { recursive: true })
  const file = path.join(OUT, `${MODE}-${N}.json`)
  fs.writeFileSync(file, JSON.stringify(R, null, 2))
  console.log(`[e1] wrote ${file}`)
}

app.whenReady().then(async () => {
  net = await startNet()
  cells = Array.from({ length: N }, (_, i) => ({ i, kind: KINDS[i % 3], partition: `persist:e1-${i}`, url: `${net.content.url}cell${i}` }))
  for (const c of cells) {
    const ses = session.fromPartition(c.partition)
    sesIndex.set(ses.storagePath, c.i)
    // <-loopback> stops Chromium's implicit loopback bypass, so 127.0.0.1 traffic really uses the proxy.
    await ses.setProxy({ proxyRules: proxyRulesFor(c.kind), proxyBypassRules: '<-loopback>' })
  }
  const wa = screen.getPrimaryDisplay().workArea
  win = new BrowserWindow({
    x: wa.x + 10, y: wa.y + 10, width: Math.min(1400, wa.width - 20), height: Math.min(860, wa.height - 20),
    backgroundColor: '#0d0f13', title: `Panoptly E1 · ${MODE}`,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: false, sandbox: false, webviewTag: MODE === 'webview', backgroundThrottling: false },
  })
  win.removeMenu()
  win.on('closed', () => app.quit())
  const ready = new Promise((r) => ipcMain.once('host-ready', r))
  win.loadFile(path.join(__dirname, 'index.html'), { query: { cfg: JSON.stringify({ mode: MODE, W, H, COLS, cells: cells.map(({ partition, url, kind }) => ({ partition, url, kind })) }) } })
  await ready
  if (MODE === 'osr') cells.forEach(createOsr)
  if (MODE === 'wcv') await createWcvs()
  if (AUTO) return auto().catch((e) => { console.error('[e1] auto failed', e); partial.error = String(e.stack || e); save(partial); app.exit(1) })
  // Interactive: RAM/CPU in the bar (R5 visibility).
  setInterval(() => {
    const m = app.getAppMetrics()
    win.webContents.send('stats', `${m.length} processes · ${Math.round(sum(m.map((p) => p.memory.workingSetSize)) / 1024)} MB · CPU ${round(sum(m.map((p) => p.cpu.percentCPUUsage)))}%`)
  }, 2000)
})

app.on('window-all-closed', () => app.quit())
