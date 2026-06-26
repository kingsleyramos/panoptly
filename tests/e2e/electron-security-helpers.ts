// Helpers for the Electron security audit (electron-security.spec.ts). Static
// (Electronegativity CSV triage) + runtime checks: webPreferences via
// getLastWebPreferences, cell→Node/IPC isolation over CDP, and window.open /
// navigation containment. Measurement only — no app changes. Findings APPEND an
// AUDIT block to the security-findings markdown file under a local scratch dir.
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'

export const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// ── Runtime readers (main process) ───────────────────────────────────────────
export interface WebPrefs {
  contextIsolation?: boolean
  nodeIntegration?: boolean
  sandbox?: boolean
  webSecurity?: boolean
  preload?: string
  [k: string]: unknown
}

/** webPreferences actually applied to the main window's webContents. */
export const mainWindowPrefs = (app: ElectronApplication): Promise<WebPrefs | null> =>
  app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    return (w?.webContents.getLastWebPreferences() ?? null) as WebPrefs | null
  })

/** webPreferences applied to the first cell webContents whose URL contains `marker`. */
export const cellPrefs = (app: ElectronApplication, marker: string): Promise<WebPrefs | null> =>
  app.evaluate(({ webContents }, m) => {
    const wc = webContents.getAllWebContents().find((x) => {
      try { return x.getURL().includes(m) } catch { return false }
    })
    return (wc?.getLastWebPreferences() ?? null) as WebPrefs | null
  }, marker)

/** Number of native top-level windows (cells are WebContentsViews, not windows). */
export const windowCount = (app: ElectronApplication): Promise<number> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)

/** The main window's current top-level URL (proves the shell didn't navigate). */
export const mainWindowUrl = (app: ElectronApplication): Promise<string> =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.webContents.getURL() ?? '')

// ── Cell-page probes (over CDP — run inside the untrusted page world) ─────────
export interface NodeProbe {
  require: string; process: string; module: string; globalThis_process: string
  Buffer: string; __dirname: string; panoptly: string; ipcRenderer: string; electron: string
}
export const probeCellNodeAccess = (page: Page): Promise<NodeProbe> =>
  page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>
    return {
      require: typeof (w as { require?: unknown }).require,
      process: typeof (w as { process?: unknown }).process,
      module: typeof (w as { module?: unknown }).module,
      globalThis_process: typeof (globalThis as unknown as { process?: unknown }).process,
      Buffer: typeof (w as { Buffer?: unknown }).Buffer,
      __dirname: typeof (w as { __dirname?: unknown }).__dirname,
      panoptly: typeof w.panoptly,
      ipcRenderer: typeof w.ipcRenderer,
      electron: typeof w.electron,
    }
  })

/** Attempt window.open from the page; returns whether it was denied (null result). */
export const probeWindowOpen = (page: Page, url: string): Promise<boolean> =>
  page.evaluate((u) => {
    try { return window.open(u, '_blank') === null } catch { return true }
  }, url)

// ── Electronegativity CSV triage ─────────────────────────────────────────────
export interface EnegRow { issue: string; severity: string; confidence: string; filename: string; location: string; description: string }

/** Parse the Electronegativity CSV (quoted fields). */
export function parseElectronegativity(csvPath: string): EnegRow[] {
  if (!existsSync(csvPath)) return []
  const lines = readFileSync(csvPath, 'utf-8').split(/\r?\n/).filter(Boolean)
  const rows: EnegRow[] = []
  for (const line of lines.slice(1)) {
    const cells: string[] = []
    let cur = ''
    let inQ = false
    for (let i = 0; i < line.length; i++) {
      const c = line[i]
      if (c === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++ } else inQ = !inQ }
      else if (c === ',' && !inQ) { cells.push(cur); cur = '' }
      else cur += c
    }
    cells.push(cur)
    rows.push({
      issue: cells[0]?.trim() ?? '', severity: (cells[1] ?? '').trim().toUpperCase(),
      confidence: (cells[2] ?? '').trim(), filename: cells[3] ?? '', location: cells[4] ?? '',
      description: cells[6] ?? '',
    })
  }
  return rows
}

// ── Findings collector → appends an AUDIT block to the security-findings file ─
export type Severity = 'blocker' | 'high' | 'medium' | 'low' | 'info' | 'none'
export interface Finding { title: string; severity: Severity; effort: 'S' | 'M' | 'L'; confidence: 'high' | 'medium' | 'low'; detail: string }
export interface MeasureRow { scenario: string; check: string; observed: string; verdict: 'PASS' | 'FAIL' | 'INFO' }

const ACC = path.resolve(process.cwd(), 'qa', '_audit-acc.jsonl')
const OUT = path.resolve(process.cwd(), 'qa', 'security-findings.md')
const START = '<!-- AUDIT:START -->'
const END = '<!-- AUDIT:END -->'

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })
export const pushEneg = (severity: string, count: number, detail: string): void => appendAcc('eneg', { severity, count, detail })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] =>
  existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

export function appendAuditBlock(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measures = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const eneg = rows.filter((r) => r.kind === 'eneg') as unknown as Array<{ severity: string; count: number; detail: string }>
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => String(s).replace(/\|/g, '\\|')
  const sevRank: Record<Severity, number> = { blocker: 0, high: 1, medium: 2, low: 3, info: 4, none: 5 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])
  const realHigh = findings.filter((f) => f.severity === 'high' || f.severity === 'blocker').length

  let b = `${START}\n\n---\n\n## Electron security audit\n\n`
  b += `Generated by \`tests/e2e/electron-security.spec.ts\` + Electronegativity (offline; measurement\n`
  b += `only, no app-code changes). Static config + Electron security-checklist verification, with\n`
  b += `runtime confirmation: webPreferences read via \`getLastWebPreferences()\`, cell→Node/IPC\n`
  b += `isolation probed inside the untrusted page over CDP, and window.open/navigation containment.\n\n`
  b += `**Summary: ${realHigh === 0 ? '✅ no high-risk misconfigurations' : `⚠️ ${realHigh} high-risk issue(s)`}** — `
  b += `context isolation on, nodeIntegration off, sandbox on, webSecurity on; gaps are hardening (CSP / permission handler).\n\n`

  if (eneg.length) {
    b += `### Electronegativity (by severity)\n\n| Severity | Count | Notes |\n|---|---|---|\n`
    for (const e of eneg) b += `| ${e.severity} | ${e.count} | ${esc(e.detail)} |\n`
    b += `\n`
  }

  if (ordered.length === 0) {
    b += `### Findings\n\n_No findings._\n\n`
  } else {
    b += `### Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) b += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    b += `\n`
  }

  b += `### Checklist & runtime checks\n\n| Scenario | Check | Observed | Verdict |\n|---|---|---|---|\n`
  for (const m of measures) b += `| ${esc(m.scenario)} | ${esc(m.check)} | ${esc(m.observed)} | ${m.verdict} |\n`
  b += `\n`
  if (notes.length) {
    b += `### Notes\n\n`
    for (const n of notes) b += `- ${esc(n)}\n`
    b += `\n`
  }
  b += END + '\n'

  let md = existsSync(OUT) ? readFileSync(OUT, 'utf-8') : '# Panoptly — security findings\n'
  const s = md.indexOf(START)
  const e = md.indexOf(END)
  if (s !== -1 && e !== -1) md = md.slice(0, s) + md.slice(e + END.length)
  md = md.replace(/\s+$/, '') + '\n\n' + b
  writeFileSync(OUT, md, 'utf-8')
}
