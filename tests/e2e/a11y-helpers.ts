// Helpers for the automated accessibility pass (a11y.spec.ts). Injects axe-core
// into the Electron renderer and runs the WCAG 2.1 AA ruleset against the app's
// main states in both themes. Measurement only — no app changes. axe is injected
// manually (not via @axe-core/playwright, whose AxeBuilder calls newPage(), which
// the Electron browser context rejects with "Target.createTarget: Not supported").
// Writes a findings markdown file under a local scratch dir.
import { test as base, _electron, expect } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import { existsSync, mkdtempSync, rmSync, writeFileSync, readFileSync, appendFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startIpEchoStub, startContentServer, type IpEchoStub, type ContentServer } from './servers'

export { expect }
const ROOT = process.cwd()
const WIN_W = 1600
const WIN_H = 1000
export const AXE_VERSION = (JSON.parse(readFileSync(path.resolve(ROOT, 'node_modules/axe-core/package.json'), 'utf-8')) as { version: string }).version
const AXE_SRC = readFileSync(path.resolve(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf-8')
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
export type Theme = 'dark' | 'light'

// ── Launch harness (mirrors ux-screens.spec.ts; parameterised by onboarding+theme) ──
function electronBinary(): string {
  const dist = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(dist)) return dist
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('electron') as unknown as string
}

export interface Harness {
  app: ElectronApplication
  win: Page
  ipEcho: IpEchoStub
  content: ContentServer
  close: () => Promise<void>
}

export async function awaitReady(win: Page): Promise<void> {
  await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
  await win.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 12000 }).catch(() => {})
  await win.getByTestId('toolbar').waitFor({ state: 'visible' })
  await win.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}' })
}

export async function launchA11y(opts: { seedOnboarding: boolean; theme: Theme }): Promise<Harness> {
  const ipEcho = await startIpEchoStub()
  const content = await startContentServer()
  const userDataDir = mkdtempSync(path.join(tmpdir(), 'panoptly-a11y-'))
  writeFileSync(
    path.join(userDataDir, 'settings.json'),
    JSON.stringify(opts.seedOnboarding ? { onboardingSeen: true, restoreOnStartup: false } : { restoreOnStartup: false }),
    'utf-8',
  )
  const env = { ...process.env } as Record<string, string>
  delete env.ELECTRON_RUN_AS_NODE
  env.PANOPTLY_USER_DATA = userDataDir
  // Theme lives in renderer localStorage (main.tsx). Seeding it via a reload
  // AFTER launch used to race the app's onboarding effect, which persists
  // onboardingSeen=true to disk the instant it decides to show the starter —
  // that write survives a reload, so an unseeded light-theme run would find
  // onboarding already "seen" and never open the dialog. PANOPTLY_INITIAL_THEME
  // is read by the preload script before the page's own scripts run, so the
  // theme is already correct on the very first paint — no reload needed.
  env.PANOPTLY_INITIAL_THEME = opts.theme

  const app = await _electron.launch({ executablePath: electronBinary(), cwd: ROOT, args: ['.'], env })
  const win = await app.firstWindow()
  await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
  await win.evaluate(
    (url) => (window as unknown as { panoptly: { settings: { setIpEchoUrl(u: string): Promise<void> } } }).panoptly.settings.setIpEchoUrl(url),
    ipEcho.url,
  )
  await sizeWindow(app)
  await awaitReady(win)
  return {
    app, win, ipEcho, content,
    async close() {
      await app.close().catch(() => {})
      await ipEcho.close().catch(() => {})
      await content.close().catch(() => {})
      rmSync(userDataDir, { recursive: true, force: true })
    },
  }
}

/**
 * Size the window so the renderer paints exactly WIN_W×WIN_H, as independently of
 * the physical display as Windows allows. A headed Electron capture is the size
 * of the OS window, so we can't emulate a viewport larger than the window — the
 * window itself must reach 1000px tall. Two things make that work on a short
 * display (e.g. a remote-desktop session under 1000px): we **un-maximize** first
 * (Windows clamps only *maximized* windows to the work area) and **pin the
 * top-left to (0,0)** instead of centering, so the overflow extends off the bottom
 * of the screen rather than being clamped — Chromium keeps its full compositor
 * surface, so the screenshot stays 1600×1000. If the OS still clamps the content
 * size (some RDP configs force-fit windows), we throw a clear, actionable error
 * instead of silently emitting an undersized baseline (the old failure mode).
 */
export async function sizeWindow(app: ElectronApplication): Promise<void> {
  const [w, h] = await app.evaluate(({ BrowserWindow }, [tw, th]) => {
    const w0 = BrowserWindow.getAllWindows()[0]
    if (w0.isMaximized()) w0.unmaximize()
    w0.setPosition(0, 0)
    w0.setContentSize(tw, th)
    return w0.getContentSize() as [number, number]
  }, [WIN_W, WIN_H])
  if (w < WIN_W || h < WIN_H) {
    throw new Error(
      `Visual harness needs a ${WIN_W}x${WIN_H} renderer but the OS clamped the window to ${w}x${h}. ` +
        `Run on a display (or remote-desktop session) at least ${WIN_H + 80}px tall, or on a machine/CI with a large virtual display.`,
    )
  }
}

// ── axe runner ───────────────────────────────────────────────────────────────
export interface AxeViolation {
  id: string
  impact: string | null
  help: string
  helpUrl: string
  nodes: Array<{ target: string; summary: string }>
}

/** Run axe against `context` (a CSS selector, or the whole document if omitted). */
export async function runAxe(win: Page, context?: string): Promise<AxeViolation[]> {
  const hasAxe = await win.evaluate(() => typeof (window as unknown as { axe?: unknown }).axe !== 'undefined')
  if (!hasAxe) await win.evaluate(AXE_SRC)
  return win.evaluate(async ({ ctx, tags }) => {
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: Array<{ id: string; impact: string | null; help: string; helpUrl: string; nodes: Array<{ target: string[]; failureSummary: string }> }> }> } }).axe
    const res = await axe.run(ctx || document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
    return res.violations.map((v) => ({
      id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
      nodes: v.nodes.map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary || '').replace(/\s+/g, ' ').trim() })),
    }))
  }, { ctx: context ?? null, tags: WCAG_TAGS })
}

// ── Findings collector → findings markdown file (local scratch dir) ──────────
const ACC = path.resolve(ROOT, 'qa', '_a11y-acc.jsonl')
const OUT = path.resolve(ROOT, 'qa', 'a11y-findings.md')

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void => appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushAudited = (state: string, theme: Theme, violationNodes: number): void => appendAcc('audited', { state, theme, violationNodes })
export const pushViolation = (state: string, theme: Theme, v: AxeViolation): void =>
  appendAcc('viol', { state, theme, rule: v.id, impact: v.impact ?? 'unknown', help: v.help, helpUrl: v.helpUrl, nodes: v.nodes.length, targets: v.nodes.slice(0, 5).map((n) => n.target), summary: v.nodes[0]?.summary ?? '' })
export const pushNote = (text: string): void => appendAcc('note', { text })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] => existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

const IMPACTS = ['critical', 'serious', 'moderate', 'minor', 'unknown'] as const
type Impact = typeof IMPACTS[number]

export function writeA11yFindings(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const audited = rows.filter((r) => r.kind === 'audited') as unknown as Array<{ state: string; theme: Theme; violationNodes: number }>
  const viols = rows.filter((r) => r.kind === 'viol') as unknown as Array<{ state: string; theme: Theme; rule: string; impact: Impact; help: string; helpUrl: string; nodes: number; targets: string[]; summary: string }>
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ')

  // Aggregate by rule.
  const byRule = new Map<string, { impact: Impact; help: string; helpUrl: string; totalNodes: number; contexts: Set<string>; targets: Set<string>; summary: string }>()
  for (const v of viols) {
    const g = byRule.get(v.rule) ?? { impact: v.impact, help: v.help, helpUrl: v.helpUrl, totalNodes: 0, contexts: new Set<string>(), targets: new Set<string>(), summary: v.summary }
    g.totalNodes += v.nodes
    g.contexts.add(`${v.state}/${v.theme}`)
    for (const t of v.targets) g.targets.add(t)
    byRule.set(v.rule, g)
  }
  const rank = (i: Impact): number => IMPACTS.indexOf(i)
  const rules = [...byRule.entries()].sort((a, b) => rank(a[1].impact) - rank(b[1].impact) || b[1].totalNodes - a[1].totalNodes)

  // Impact summary (distinct rules + total node occurrences).
  const sevRules: Record<Impact, number> = { critical: 0, serious: 0, moderate: 0, minor: 0, unknown: 0 }
  const sevNodes: Record<Impact, number> = { critical: 0, serious: 0, moderate: 0, minor: 0, unknown: 0 }
  for (const [, g] of byRule) { sevRules[g.impact]++; sevNodes[g.impact] += g.totalNodes }

  const states = [...new Set(audited.map((a) => a.state))]
  const themes: Theme[] = ['dark', 'light']

  let md = `# Panoptly — accessibility (axe-core, WCAG 2.1 AA)\n\n`
  md += `Generated by \`tests/e2e/a11y-helpers.ts\` + \`a11y.spec.ts\` (offline harness; measurement only,\n`
  md += `no app-code changes). axe-core ${AXE_VERSION} is injected into the renderer and run with tags\n`
  md += `\`${WCAG_TAGS.join(', ')}\` against each state in both themes. **Complements the UX/UI code-pass —\n`
  md += `findings are flagged, not fixed.**\n\n`
  md += `> **Scope:** axe sees the renderer DOM only — Panoptly's own chrome (toolbar, config panel,\n`
  md += `> popovers, dialogs, per-cell chrome strips, parked tray, slot table). Live cell BODIES are\n`
  md += `> native \`WebContentsView\`s outside the renderer DOM and are not analyzable here (the page\n`
  md += `> inside a cell is the visited site's responsibility, not the app's).\n\n`

  md += `## Summary by impact\n\n| Impact | Rules | Total occurrences |\n|---|---|---|\n`
  for (const i of IMPACTS) if (sevRules[i]) md += `| ${i} | ${sevRules[i]} | ${sevNodes[i]} |\n`
  md += `| **Total** | **${byRule.size}** | **${viols.reduce((s, v) => s + v.nodes, 0)}** |\n\n`

  // State × theme matrix (violation node counts).
  md += `## States audited (violation occurrences)\n\n| State | dark | light |\n|---|---|---|\n`
  for (const s of states) {
    const cell = (t: Theme): string => {
      const a = audited.find((x) => x.state === s && x.theme === t)
      return a ? String(a.violationNodes) : '—'
    }
    md += `| ${esc(s)} | ${cell('dark')} | ${cell('light')} |\n`
  }
  md += `\n`

  md += `## Findings (by rule, worst impact first)\n\n`
  md += `| Impact | Rule | Occurrences | Contexts | Issue |\n|---|---|---|---|---|\n`
  for (const [rule, g] of rules) md += `| ${g.impact} | \`${rule}\` | ${g.totalNodes} | ${g.contexts.size} | ${esc(g.help)} |\n`
  md += `\n`

  md += `## Detail\n\n`
  for (const [rule, g] of rules) {
    md += `### \`${rule}\` — ${g.impact} (${g.totalNodes} occurrence${g.totalNodes === 1 ? '' : 's'})\n\n`
    md += `${esc(g.help)}. [Reference](${g.helpUrl})\n\n`
    md += `- **Where:** ${[...g.contexts].sort().join(', ')}\n`
    md += `- **Sample elements:**\n`
    for (const t of [...g.targets].slice(0, 8)) md += `  - \`${esc(t)}\`\n`
    if (g.summary) md += `- **axe says:** ${esc(g.summary)}\n`
    md += `\n`
  }

  if (notes.length) {
    md += `## Notes\n\n`
    for (const n of notes) md += `- ${esc(n)}\n`
    md += `\n`
  }
  void themes
  writeFileSync(OUT, md, 'utf-8')
}

export const base_test = base
