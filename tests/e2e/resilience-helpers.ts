// Injection + assertion helpers for the resilience / fault-injection pass
// (resilience.spec.ts). Measurement + fault-injection only — drives the app
// through `window.panoptly.*` IPC and `electronApp.evaluate()`, no app changes.
// Fully offline. Findings append to the perf pass's findings markdown file.
import http from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'

// ── Fault injectors (over the main process) ──────────────────────────────────

/** Force-crash the renderer of the cell whose URL contains `marker`. Fires the
 *  `render-process-gone` event the app would need to handle. Returns true if a
 *  matching webContents was found and crashed. */
export async function crashCellRenderer(app: ElectronApplication, marker: string): Promise<boolean> {
  return app.evaluate(({ webContents }, m) => {
    const target = webContents.getAllWebContents().find((w) => {
      try {
        return w.getURL().includes(m)
      } catch {
        return false
      }
    })
    if (!target) return false
    target.forcefullyCrashRenderer()
    return true
  }, marker)
}

/** Replace dialog.showSaveDialog so a user "Save" resolves to a path in a
 *  non-existent directory — the REAL writeFile then fails ENOENT, exercising the
 *  app's disk-write-failure path without monkeypatching fs. */
export async function stubSaveToBadPath(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ dialog }) => {
    const badDir = process.platform === 'win32'
      ? 'Z:\\panoptly-nonexistent-dir-xyz'
      : '/panoptly-nonexistent-dir-xyz'
    // showSaveDialog returns { canceled, filePath }
    ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async () => ({
      canceled: false,
      filePath: badDir + '/session.json',
    })
    // saveSession also gates on showMessageBoxSync when parked cells exist — make
    // it auto-"Continue" (0) so the test never blocks on a native modal.
    ;(dialog as unknown as { showMessageBoxSync: unknown }).showMessageBoxSync = () => 0
    // Capture any error-box the app surfaces, so the test can assert on it.
    const w = globalThis as unknown as { __errorBoxes: string[] }
    w.__errorBoxes = []
    ;(dialog as unknown as { showErrorBox: unknown }).showErrorBox = (title: string, content: string) => {
      w.__errorBoxes.push(`${title}: ${content}`)
    }
  })
}

/** How many error boxes the app surfaced since stubSaveToBadPath (proves whether
 *  a failed save is reported to the user or fails silently). */
export function errorBoxCount(app: ElectronApplication): Promise<number> {
  return app.evaluate(() => (globalThis as unknown as { __errorBoxes?: string[] }).__errorBoxes?.length ?? 0)
}

/** True if the main process answers within `timeoutMs` (not crashed/wedged). */
export async function appResponsive(app: ElectronApplication, timeoutMs = 5000): Promise<boolean> {
  const probe = app
    .evaluate(({ app }) => app.getAppMetrics().length)
    .then((n) => n > 0)
    .catch(() => false)
  const timeout = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs))
  return Promise.race([probe, timeout])
}

// ── Drivers (renderer IPC bridge) ────────────────────────────────────────────

export const verifyCell = (w: Page, slot: number): Promise<void> =>
  w.evaluate((s) => window.panoptly.cell.verify(s), slot)

export const verifyAll = (w: Page): Promise<void> =>
  w.evaluate(() => window.panoptly.verifyAll())

/** Count slots in the verified sink whose `dead` flag matches (poll target). */
export const countVerifiedDead = (w: Page, wantDead: boolean): Promise<number> =>
  w.evaluate((d) => {
    const m = (window as unknown as { __resilVerified?: Record<number, { dead: boolean }> }).__resilVerified ?? {}
    return Object.values(m).filter((v) => v.dead === d).length
  }, wantDead)

export interface VerifiedRec { slotIndex: number; ip: string; geo: string; dead: boolean; errorType?: string; errorDetail?: string }

/** Install a CELL_PROXY_VERIFIED sink (captures the full payload incl. errorType,
 *  which helpers.ts's installVerifiedCapture drops). Call before verifying.
 *  Mirrors the renderer's H-2 handling: a `cleared` signal (sent at (re)launch
 *  start to drop the prior cell's stale verdict) DELETES the slot's entry rather
 *  than being stored, so getVerified/waitForVerified wait for the real result. */
export const installVerifiedSink = (w: Page): Promise<void> =>
  w.evaluate(() => {
    const m: Record<number, unknown> = {}
    ;(window as unknown as { __resilVerified: Record<number, unknown> }).__resilVerified = m
    window.panoptly.on.cellProxyVerified((d) => {
      if ((d as { cleared?: boolean }).cleared) delete m[d.slotIndex]
      else m[d.slotIndex] = d
    })
  })

/** Read the last verification payload for `slot` (poll after verify). */
export const getVerified = (w: Page, slot: number): Promise<VerifiedRec | undefined> =>
  w.evaluate((s) => (window as unknown as { __resilVerified?: Record<number, VerifiedRec> }).__resilVerified?.[s], slot)

/** Poll until a verification payload exists for `slot`, else throw. */
export async function waitForVerified(w: Page, slot: number, timeoutMs = 20000): Promise<VerifiedRec> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const v = await getVerified(w, slot)
    if (v) return v
    if (Date.now() > deadline) throw new Error(`no verification for slot ${slot} within ${timeoutMs}ms`)
    await delay(200)
  }
}

export const reloadCell = (w: Page, slot: number): Promise<void> =>
  w.evaluate((s) => window.panoptly.cell.reload(s, 'normal'), slot)

/** Navigate a cell to `url`. Use a cache-busting query to force a real network
 *  fetch (a 'normal' reload can serve from cache and never hit the server). */
export const loadCell = (w: Page, slot: number, url: string): Promise<void> =>
  w.evaluate((a) => window.panoptly.cell.loadUrl(a.slot, a.url), { slot, url })

export const restoreSession = (w: Page, file: unknown): Promise<boolean> =>
  w.evaluate((f) => window.panoptly.session.restore(f as never), file)

export const saveSession = (w: Page): Promise<void> =>
  w.evaluate(() => window.panoptly.session.save())

/** Count grid cells whose per-cell `status` matches (NOTE: getGridState's `state`
 *  is 'live' for any active cell regardless of load status — a dead-renderer or
 *  failed-load cell is still state:'live' but status:'dead'). */
export const statusCount = (w: Page, status: string): Promise<number> =>
  w.evaluate(async (s) =>
    (await window.panoptly.getGridState()).cells.filter((c) => c.status === s).length, status)

/** First cell's status at `slot` (or 'empty' if no active cell there). */
export const cellStatus = (w: Page, slot: number): Promise<string> =>
  w.evaluate(async (i) => {
    const g = await window.panoptly.getGridState()
    const c = g.cells.find((x) => x.slotIndex === i)
    return c ? c.status : 'empty'
  }, slot)

export const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Poll until at least `want` cells report `status`, else throw. */
export async function waitForStatus(w: Page, status: string, want: number, timeoutMs = 30000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if ((await statusCount(w, status)) >= want) return
    if (Date.now() > deadline)
      throw new Error(`only ${await statusCount(w, status)}/${want} cells reached status='${status}' in ${timeoutMs}ms`)
    await delay(250)
  }
}

// ── Toggle content server (powers "all network fails, then restored") ────────

export interface ToggleServer {
  url: string
  port: number
  setFail: (fail: boolean) => void
  close: () => Promise<void>
}

/**
 * Serves a small page normally; in fail mode it DESTROYS the socket on every
 * request (so Chromium reports a load failure → did-fail-load → cell 'dead',
 * not an HTTP error page). Toggle with setFail to simulate a network outage and
 * its recovery, all on loopback (page loads bypass the proxy — no proxy needed).
 */
export async function startToggleServer(): Promise<ToggleServer> {
  let fail = false
  const page =
    `<!doctype html><meta charset=utf-8><title>resil</title>` +
    `<body style="margin:0;min-height:1500px;background:#0a0"><h1 id=ok>online</h1></body>`
  const server = http.createServer((req, res) => {
    if (fail) {
      req.socket.destroy() // abrupt reset → ERR_CONNECTION_RESET / ERR_EMPTY_RESPONSE
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end(page)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/`,
    port,
    setFail: (f: boolean) => { fail = f },
    close: async () => {
      server.closeAllConnections?.()
      server.close()
      await once(server, 'close').catch(() => {})
    },
  }
}

/** A loopback TCP port that nothing is listening on (for "endpoint down").
 *  Opens a server on :0, reads the assigned port, then closes it — the port is
 *  now free, so a connection there is refused (deterministic, offline). */
export async function deadLoopbackUrl(): Promise<string> {
  const s = http.createServer()
  s.listen(0, '127.0.0.1')
  await once(s, 'listening')
  const { port } = s.address() as AddressInfo
  await new Promise<void>((r) => s.close(() => r()))
  return `http://127.0.0.1:${port}/json/`
}

// ── Findings collector (separate JSONL; appends to the perf-findings file) ────
// Mirrors the perf pass: results persist to disk so they survive Playwright's
// worker-restart-on-failure (several resilience tests fail by design).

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
  fault: string
  observed: string
  verdict: 'PASS' | 'FAIL' | 'INFO'
}

const ACC = path.resolve(process.cwd(), 'qa', '_resil-acc.jsonl')
const FINDINGS_MD = path.resolve(process.cwd(), 'qa', 'perf-findings.md')
const START = '<!-- RESIL:START -->'
const END = '<!-- RESIL:END -->'

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] =>
  existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

/** Build the resilience markdown block and splice it into the perf-findings file
 *  between RESIL markers (idempotent: replaces a prior block, else appends). */
export function appendFindingsBlock(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measures = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  const sevRank: Record<Severity, number> = { critical: 0, high: 1, medium: 2, low: 3, none: 4 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])

  let b = `${START}\n\n---\n\n## Resilience / fault-injection\n\n`
  b += `Generated by \`tests/e2e/resilience.spec.ts\` (offline harness; fault-injection only, no\n`
  b += `app-code changes). Each fault is injected over \`window.panoptly.*\` IPC or\n`
  b += `\`electronApp.evaluate()\`, then the universal invariant — **main process still responds**\n`
  b += `(no crash / no hang) — is hard-asserted, and the graceful-degradation specifics are graded.\n`
  b += `Note: an exception inside an \`ipcMain.handle\` does **not** crash main — Electron turns it\n`
  b += `into a rejected \`invoke\`; the real risks below are **data loss** and **silent failure**.\n\n`

  if (ordered.length === 0) {
    b += `### Findings\n\n_No crashes, hangs, or data loss detected._\n\n`
  } else {
    b += `### Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) b += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    b += `\n`
  }

  b += `### Observations\n\n| Scenario | Fault injected | Observed | Verdict |\n|---|---|---|---|\n`
  for (const m of measures) b += `| ${esc(m.scenario)} | ${esc(m.fault)} | ${esc(m.observed)} | ${m.verdict} |\n`
  b += `\n`
  if (notes.length) {
    b += `### Notes\n\n`
    for (const n of notes) b += `- ${esc(n)}\n`
    b += `\n`
  }
  b += END + '\n'

  let md = existsSync(FINDINGS_MD) ? readFileSync(FINDINGS_MD, 'utf-8') : '# Panoptly — findings\n'
  const s = md.indexOf(START)
  const e = md.indexOf(END)
  if (s !== -1 && e !== -1) md = md.slice(0, s) + md.slice(e + END.length)
  md = md.replace(/\s+$/, '') + '\n\n' + b
  writeFileSync(FINDINGS_MD, md, 'utf-8')
}
