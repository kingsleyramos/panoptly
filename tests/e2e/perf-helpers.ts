// Shared instrumentation for the performance + leak pass (perf.spec.ts).
//
// Everything here is MEASUREMENT and FAULT INJECTION only — it drives the app
// through the same `window.panoptly.*` IPC the renderer uses and samples process
// metrics via `app.getAppMetrics()` over `electronApp.evaluate()`. No app code is
// touched. Fully offline: cells load a local busy/idle HTTP server started here.
import http from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { ElectronApplication, Page } from '@playwright/test'

// ── Process-metric sampling ─────────────────────────────────────────────────
// app.getAppMetrics() returns one entry per OS process. `type` buckets them:
//   Browser = the main process · GPU = the GPU process · Utility = network/util
//   Tab     = every renderer (the main window + one per cell WebContentsView).
// workingSetSize is in KB (the app divides by 1024 for its own stats bar).

export interface ProcMetric {
  pid: number
  type: string
  rssMb: number
  cpu: number
}

export interface Sample {
  t: number // ms since the run's t0 (set by the caller)
  totalRssMb: number
  count: number
  byType: Record<string, { rssMb: number; cpu: number; count: number }>
}

/** Raw per-process snapshot. */
export function rawMetrics(app: ElectronApplication): Promise<ProcMetric[]> {
  return app.evaluate(({ app }) =>
    app.getAppMetrics().map((m) => ({
      pid: m.pid,
      type: m.type,
      rssMb: m.memory.workingSetSize / 1024,
      cpu: m.cpu.percentCPUUsage,
    })),
  )
}

/** One aggregated sample (total + per-type). `t` is filled by the caller. */
export async function sample(app: ElectronApplication, t = 0): Promise<Sample> {
  const ms = await rawMetrics(app)
  const byType: Sample['byType'] = {}
  let totalRssMb = 0
  for (const m of ms) {
    totalRssMb += m.rssMb
    const b = (byType[m.type] ??= { rssMb: 0, cpu: 0, count: 0 })
    b.rssMb += m.rssMb
    b.cpu += m.cpu
    b.count++
  }
  return { t, totalRssMb, count: ms.length, byType }
}

/** Poll `sample` every `intervalMs` for `durationMs`; t is ms since t0=now. */
export async function sampleSeries(
  app: ElectronApplication,
  durationMs: number,
  intervalMs: number,
): Promise<Sample[]> {
  const t0 = Date.now()
  const out: Sample[] = []
  for (;;) {
    out.push(await sample(app, Date.now() - t0))
    if (Date.now() - t0 >= durationMs) break
    await delay(intervalMs)
  }
  return out
}

export const rssMb = (s: Sample): number => s.totalRssMb
export const typeRss = (s: Sample, type: string): number => s.byType[type]?.rssMb ?? 0
export const typeCpu = (s: Sample, type: string): number => s.byType[type]?.cpu ?? 0
export const mainRss = (s: Sample): number => typeRss(s, 'Browser')
export const tabRss = (s: Sample): number => typeRss(s, 'Tab')

export const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// ── Linear-fit + plateau helpers (leak / climb detection) ───────────────────

/** Least-squares slope of totalRssMb vs t (MB per minute). */
export function slopeMbPerMin(samples: Sample[]): number {
  const n = samples.length
  if (n < 2) return 0
  const xs = samples.map((s) => s.t / 60000) // minutes
  const ys = samples.map((s) => s.totalRssMb)
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let den = 0
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my)
    den += (xs[i] - mx) ** 2
  }
  return den === 0 ? 0 : num / den
}

export const maxRss = (samples: Sample[]): number => Math.max(...samples.map((s) => s.totalRssMb))
export const lastRss = (samples: Sample[]): number => samples[samples.length - 1].totalRssMb
/** Mean total RSS over the last `n` samples (noise-robust "final" for cycle tests). */
export function meanLastRss(samples: Sample[], n = 3): number {
  const tail = samples.slice(-Math.min(n, samples.length))
  return tail.reduce((a, s) => a + s.totalRssMb, 0) / tail.length
}
/** Median total RSS over the last `frac` fraction of the series (the plateau). */
export function plateauRss(samples: Sample[], frac = 0.5): number {
  const tail = samples.slice(Math.floor(samples.length * (1 - frac)))
  const vals = tail.map((s) => s.totalRssMb).sort((a, b) => a - b)
  return vals[Math.floor(vals.length / 2)]
}

// ── Drivers (the renderer's own IPC bridge) ─────────────────────────────────

export const setGrid = (w: Page, rows: number, cols: number): Promise<void> =>
  w.evaluate(([r, c]) => window.panoptly.grid.setSize(r, c), [rows, cols] as const)

export interface LaunchItem { slotIndex: number; proxyLine: string; url: string }
export const launchBatch = (
  w: Page,
  items: LaunchItem[],
  concurrency = 6,
  delayMs = 0,
): Promise<void> =>
  w.evaluate((a) => window.panoptly.launchBatch(a), { items, concurrency, delayMs })

export const launchCell = (w: Page, slot: number, proxy: string, url: string): Promise<unknown> =>
  w.evaluate((a) => window.panoptly.cell.launch(a.slot, a.proxy, a.url), { slot, proxy, url })

export const closeCell = (w: Page, slot: number): Promise<void> =>
  w.evaluate((s) => window.panoptly.cell.close(s), slot)

export const closeAll = (w: Page): Promise<void> => w.evaluate(() => window.panoptly.closeAll())

export const reloadCell = (w: Page, slot: number): Promise<void> =>
  w.evaluate((s) => window.panoptly.cell.reload(s, 'normal'), slot)

export const setThrottle = (w: Page, on: boolean): Promise<void> =>
  w.evaluate((e) => window.panoptly.settings.setThrottleInactive(e), on)

// buildGridState() in main only emits 'live'/'empty' over the grid slots — parked
// cells live outside the slots, so live count comes from getGridState but parked
// count must come from a workspace snapshot (which serialises both).
export const liveCount = (w: Page): Promise<number> =>
  w.evaluate(async () =>
    (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length,
  )

export const parkedCount = (w: Page): Promise<number> =>
  w.evaluate(async () =>
    (await window.panoptly.session.snapshot()).cells.filter((c) => c.state === 'parked').length,
  )

/** Poll until `live` cells report live, or throw after timeoutMs. */
export async function waitForLive(w: Page, want: number, timeoutMs = 60000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if ((await liveCount(w)) >= want) return
    if (Date.now() > deadline) throw new Error(`only ${await liveCount(w)}/${want} live within ${timeoutMs}ms`)
    await delay(250)
  }
}

/** Poll until exactly `want` cells are live (for shrink-to-target waits). */
export async function waitForLiveExact(w: Page, want: number, timeoutMs = 30000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if ((await liveCount(w)) === want) return
    if (Date.now() > deadline) throw new Error(`live=${await liveCount(w)} != ${want} within ${timeoutMs}ms`)
    await delay(200)
  }
}

// ── Offline content servers ─────────────────────────────────────────────────

export interface BusyServer {
  url: string // idle (static) page
  busyUrl: string // continuously-animating page (canvas rAF) — frame-rate sensitive
  port: number
  close: () => Promise<void>
}

/**
 * Two pages from one server:
 *  • "/" (and "/idle…") — a static tall page (no scripted paint).
 *  • "/busy…" — a full-window <canvas> driven by an unbounded requestAnimationFrame
 *    loop that repaints every frame, so its GPU/compositor cost scales with the
 *    cell's frame rate. This is what makes throttle-inactive measurable: a static
 *    page paints ~0 regardless of fps, so only an animating page shows the cap.
 */
export async function startBusyServer(): Promise<BusyServer> {
  const idle =
    `<!doctype html><meta charset=utf-8><title>perf-idle</title>` +
    `<body style="margin:0;min-height:3000px;background:#123"><h1>idle</h1></body>`
  // Heavy per-frame work so a frame-rate cap (60→8 fps) shows clearly in CPU/GPU:
  // a full-canvas gradient repaint + ~3000 stroked arcs every animation frame.
  const busy =
    `<!doctype html><meta charset=utf-8><title>perf-busy</title>` +
    `<body style="margin:0;overflow:hidden;background:#000">` +
    `<canvas id=c></canvas><script>` +
    `var c=document.getElementById('c'),x=c.getContext('2d'),t=0;` +
    `function r(){c.width=window.innerWidth||800;c.height=window.innerHeight||600;}` +
    `window.addEventListener('resize',r);r();` +
    `(function f(){t+=0.05;` +
    `var g=x.createLinearGradient(0,0,c.width,c.height);` +
    `g.addColorStop(0,'hsl('+((t*40)%360)+',70%,50%)');g.addColorStop(1,'hsl('+((t*40+180)%360)+',70%,40%)');` +
    `x.fillStyle=g;x.fillRect(0,0,c.width,c.height);` +
    `for(var i=0;i<3000;i++){x.strokeStyle='rgba(255,255,255,0.4)';x.lineWidth=2;` +
    `x.beginPath();x.arc((Math.sin(t+i)*0.5+0.5)*c.width,(Math.cos(t*1.3+i*0.7)*0.5+0.5)*c.height,4+(i%6),0,7);x.stroke();}` +
    `requestAnimationFrame(f);})();</script></body>`
  const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end((req.url ?? '').includes('busy') ? busy : idle)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/idle`,
    busyUrl: `http://127.0.0.1:${port}/busy`,
    port,
    close: async () => {
      server.closeAllConnections?.()
      server.close()
      await once(server, 'close').catch(() => {})
    },
  }
}

// ── Findings collector ───────────────────────────────────────────────────────
// Results are persisted to an append-only JSONL on disk, NOT just module arrays.
// Playwright restarts the worker after a failed test (to isolate state), which
// would wipe in-memory collectors — but a failing assertion IS a finding here, so
// the report must survive it. Every test appends its rows before asserting; the
// afterAll in whichever worker finishes last reads the full JSONL and writes the
// markdown. resetAcc() is called once at the very start of the first test.
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import nodePath from 'node:path'

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'none'
export interface Finding {
  title: string
  severity: Severity
  effort: 'S' | 'M' | 'L'
  confidence: 'high' | 'medium' | 'low'
  detail: string
}
export interface MeasureRow {
  scenario: string
  metric: string
  value: string
  verdict: 'PASS' | 'FAIL' | 'INFO'
}

const ACC = nodePath.resolve(process.cwd(), 'qa', '_perf-acc.jsonl')

export function resetAcc(): void {
  writeFileSync(ACC, '', 'utf-8')
}
function appendAcc(kind: string, obj: Record<string, unknown>): void {
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
}
export interface AccRow { kind: 'measure' | 'finding' | 'note'; [k: string]: unknown }
export function readAcc(): AccRow[] {
  if (!existsSync(ACC)) return []
  return readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow)
}

export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })

export const fmtMb = (n: number): string => `${n.toFixed(0)} MB`
export const pct = (n: number): string => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`
