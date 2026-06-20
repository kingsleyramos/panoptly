/**
 * Electron security audit. Static (Electronegativity CSV triage + config review)
 * plus runtime checks against the Electron security checklist. Measurement only —
 * NO app-code changes. Findings APPEND to qa/security-findings.md (AUDIT block).
 *
 * The CSV is produced out-of-band: npx @doyensec/electronegativity -i . -o qa/_electronegativity.csv
 * Run: npx playwright test electron-security
 */
import { test, expect } from './fixtures'
import path from 'node:path'
import { setGrid, launchCell, waitForLive } from './perf-helpers'
import { startContentServer } from './servers'
import {
  delay, mainWindowPrefs, cellPrefs, windowCount, mainWindowUrl,
  probeCellNodeAccess, probeWindowOpen, parseElectronegativity,
  resetAcc, pushMeasure, pushFinding, pushNote, pushEneg, appendAuditBlock,
  type WebPrefs,
} from './electron-security-helpers'

const record = (scenario: string, check: string, observed: string, verdict: 'PASS' | 'FAIL' | 'INFO'): void =>
  pushMeasure({ scenario, check, observed, verdict })

const TRIAGE: Record<string, string> = {
  CONTEXT_ISOLATION_JS_CHECK: 'FALSE POSITIVE — contextIsolation:true is set (runtime-verified)',
  CSP_GLOBAL_CHECK: 'REAL — no CSP (finding)',
  PERMISSION_REQUEST_HANDLER_GLOBAL_CHECK: 'REAL — no permission handler (finding)',
  DANGEROUS_FUNCTIONS_JS_CHECK: 'NOISE — test files (perf.spec.ts test.setTimeout), not app code',
  AUXCLICK_JS_CHECK: 'LOW — middle-click new-window heuristic on the trusted main window',
  SANDBOX_JS_CHECK: 'INFO — sandbox defaults on (runtime-verified true)',
  AVAILABLE_SECURITY_FIXES_GLOBAL_CHECK: 'INFO — verify the Electron version is current',
}

test('electron security checklist + runtime isolation/navigation', async ({ electronApp, mainWindow, cells }) => {
  test.setTimeout(120_000)
  resetAcc()
  const srv = await startContentServer()
  try {
    // ── Electronegativity CSV triage (by severity) ──
    const eneg = parseElectronegativity(path.resolve(process.cwd(), 'qa', '_electronegativity.csv'))
    if (eneg.length === 0) {
      pushNote('Electronegativity CSV (qa/_electronegativity.csv) not found — run `npx @doyensec/electronegativity -i . -o qa/_electronegativity.csv` first. Static review below still applies.')
    } else {
      const bySev = new Map<string, string[]>()
      for (const r of eneg) {
        const arr = bySev.get(r.severity) ?? []
        arr.push(`${r.issue}${TRIAGE[r.issue] ? ` (${TRIAGE[r.issue]})` : ''}`)
        bySev.set(r.severity, arr)
      }
      for (const [sev, issues] of bySev) {
        const uniq = [...new Set(issues)]
        pushEneg(sev, issues.length, uniq.join('; '))
      }
      pushNote(`Electronegativity scanned the project tree (${eneg.length} raw results). The one HIGH (CONTEXT_ISOLATION on mainWindow) is a false positive — the code sets contextIsolation:true; confirmed at runtime below. The DANGEROUS_FUNCTIONS hits are in test files, not the app.`)
    }

    // ── Launch a cell so we can read its webPreferences + probe its page ──
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, '', `${srv.url}auditcell`)
    await waitForLive(mainWindow, 1)
    const cellPage = await cells.waitForCell('auditcell')
    await cellPage.waitForLoadState('domcontentloaded')

    const main = (await mainWindowPrefs(electronApp)) ?? {}
    const cell = (await cellPrefs(electronApp, 'auditcell')) ?? {}
    const on = (v: unknown): boolean => v !== false // Electron defaults: true unless explicitly false
    const off = (v: unknown): boolean => v !== true

    // ── Checklist: webPreferences (main window + cell) ──
    for (const [label, p] of [['Main window', main], ['Cell', cell]] as [string, WebPrefs][]) {
      const ci = p.contextIsolation, ni = p.nodeIntegration, sb = p.sandbox, ws = p.webSecurity
      record('Checklist', `${label}: contextIsolation ON`, `contextIsolation=${ci}`, on(ci) ? 'PASS' : 'FAIL')
      record('Checklist', `${label}: nodeIntegration OFF`, `nodeIntegration=${ni}`, off(ni) ? 'PASS' : 'FAIL')
      record('Checklist', `${label}: sandbox ENABLED`, `sandbox=${sb}${sb === undefined ? ' (default→on)' : ''}`, on(sb) ? 'PASS' : 'FAIL')
      record('Checklist', `${label}: webSecurity NOT disabled`, `webSecurity=${ws}${ws === undefined ? ' (default→on)' : ''}`, on(ws) ? 'PASS' : 'FAIL')
      if (!on(ci)) pushFinding({ title: `${label} has contextIsolation disabled`, severity: 'high', effort: 'M', confidence: 'high', detail: `contextIsolation=${ci} — a renderer can reach Electron/Node internals.` })
      if (!off(ni)) pushFinding({ title: `${label} has nodeIntegration enabled`, severity: 'high', effort: 'M', confidence: 'high', detail: `nodeIntegration=${ni} — page JS gets Node APIs.` })
      if (!on(ws)) pushFinding({ title: `${label} has webSecurity disabled`, severity: 'high', effort: 'M', confidence: 'high', detail: `webSecurity=${ws} — same-origin policy is off.` })
    }
    // ── CSP (app renderer) ──
    const csp = await mainWindow.evaluate(() => {
      const m = document.querySelector('meta[http-equiv="Content-Security-Policy" i]')
      return m ? m.getAttribute('content') : null
    })
    record('Checklist', 'Content-Security-Policy set on the app renderer', csp ? `present: ${csp.slice(0, 60)}` : 'ABSENT (no meta CSP; no onHeadersReceived CSP in main)', csp ? 'PASS' : 'FAIL')
    if (!csp) pushFinding({
      title: 'No Content-Security-Policy',
      severity: 'medium', effort: 'M', confidence: 'high',
      detail: 'The app renderer (loaded from file://) sets no CSP — neither a <meta http-equiv="Content-Security-Policy"> nor a session.webRequest.onHeadersReceived policy. Electronegativity flags this CERTAIN. With contextIsolation+sandbox the blast radius is limited, but a CSP is defense-in-depth against injected/remote script in the privileged renderer. Add a restrictive CSP (e.g. default-src \'self\').',
    })

    // ── Permission request handler (#38) ──
    // Probe a sensitive permission from inside the (untrusted) cell page: with a
    // deny-by-default handler registered on the cell session, the geolocation
    // permission must read 'denied' rather than Electron's permissive default.
    const cellPerms = await cellPage.evaluate(async () => {
      const q = async (name: string): Promise<string> => {
        try { return (await navigator.permissions.query({ name: name as PermissionName })).state } catch { return 'error' }
      }
      return { geolocation: await q('geolocation'), notifications: await q('notifications') }
    })
    const permsDenied = cellPerms.geolocation === 'denied'
    record('Checklist', 'PermissionRequestHandler restricts cell permissions', `cell geolocation query → ${cellPerms.geolocation}; notifications → ${cellPerms.notifications}`, permsDenied ? 'PASS' : 'FAIL')
    if (!permsDenied) pushFinding({
      title: 'No permission request handler for cell content',
      severity: 'medium', effort: 'S', confidence: 'high',
      detail: 'Cells load untrusted web pages but no session.setPermissionRequestHandler/setPermissionCheckHandler is registered, so permission prompts (geolocation, camera/mic, notifications, etc.) fall back to Electron defaults rather than being denied/scoped. Electronegativity flags this CERTAIN. Register a handler on cell sessions that denies sensitive permissions by default.',
    })

    // ── Runtime: a cell page cannot reach Node / require / the IPC bridge ──
    const probe = await probeCellNodeAccess(cellPage)
    const nodeReachable = [probe.require, probe.process, probe.module, probe.Buffer, probe.__dirname, probe.globalThis_process].some((t) => t !== 'undefined')
    const bridgeReachable = probe.panoptly !== 'undefined' || probe.ipcRenderer !== 'undefined' || probe.electron !== 'undefined'
    record('Runtime isolation', 'cell page: Node/require/process unreachable', JSON.stringify({ require: probe.require, process: probe.process, module: probe.module, Buffer: probe.Buffer, __dirname: probe.__dirname }), nodeReachable ? 'FAIL' : 'PASS')
    record('Runtime isolation', 'cell page: IPC bridge (window.panoptly/ipcRenderer/electron) unreachable', JSON.stringify({ panoptly: probe.panoptly, ipcRenderer: probe.ipcRenderer, electron: probe.electron }), bridgeReachable ? 'FAIL' : 'PASS')
    if (nodeReachable) pushFinding({ title: 'Cell page can reach Node/require/process', severity: 'blocker', effort: 'M', confidence: 'high', detail: `An untrusted cell page sees Node globals (${JSON.stringify(probe)}) — full RCE surface.` })
    if (bridgeReachable) pushFinding({ title: "Cell page can reach the app's IPC bridge", severity: 'high', effort: 'M', confidence: 'high', detail: `An untrusted cell page sees window.${probe.panoptly !== 'undefined' ? 'panoptly' : probe.ipcRenderer !== 'undefined' ? 'ipcRenderer' : 'electron'} — it can drive privileged main IPC.` })
    record('Checklist', 'Cell preload exposes no contextBridge API (minimal mirror agent)', 'cellAgent.ts calls no contextBridge.exposeInMainWorld (only ipcRenderer in the isolated preload world); page sees no window bridge', bridgeReachable ? 'FAIL' : 'PASS')

    // ── Runtime: window.open / navigation containment ──
    const winsBefore = await windowCount(electronApp)
    const urlBefore = await mainWindowUrl(electronApp)
    const denied = await probeWindowOpen(cellPage, `${srv.url}popup-probe`)
    await delay(600)
    const winsAfter = await windowCount(electronApp)
    const urlAfter = await mainWindowUrl(electronApp)
    const noNativeWindow = winsAfter === winsBefore && winsBefore === 1
    const shellIntact = urlAfter === urlBefore
    record('Navigation', 'window.open from a cell is denied (no native window)', `window.open→null=${denied}; native windows ${winsBefore}→${winsAfter}`, denied && noNativeWindow ? 'PASS' : 'FAIL')
    record('Navigation', 'cell cannot navigate/escape the shell window', `main window URL unchanged (${shellIntact}); still file://app`, shellIntact ? 'PASS' : 'FAIL')
    if (!denied || !noNativeWindow) pushFinding({ title: 'window.open from a cell escapes into a native window', severity: 'high', effort: 'M', confidence: 'high', detail: `setWindowOpenHandler did not deny: window.open returned ${denied ? 'null' : 'a window'}, native window count ${winsBefore}→${winsAfter}.` })
    if (!shellIntact) pushFinding({ title: 'A cell can navigate the shell window', severity: 'high', effort: 'M', confidence: 'high', detail: `The main window URL changed from ${urlBefore} to ${urlAfter} after cell activity.` })

    pushNote('setWindowOpenHandler on each cell returns {action:\'deny\'} and instead loads http(s) popups in the SAME cell (src/main/index.ts:728) — popups stay proxied and inside the grid, no native window. No shell.openExternal / webviewTag / enableRemoteModule in main. The main window has no will-navigate guard, but it loads only the bundled app (file://) — low risk; a will-navigate deny is defense-in-depth.')
    pushNote('Electron version: the build reports 36.9.x (Electronegativity could not classify it for CVEs). Confirm it is the latest 36.x patch and watch Electron security releases.')

    console.log(`[audit] main=${JSON.stringify({ ci: main.contextIsolation, ni: main.nodeIntegration, sb: main.sandbox })} cell=${JSON.stringify({ ci: cell.contextIsolation, ni: cell.nodeIntegration, sb: cell.sandbox })} node=${nodeReachable} bridge=${bridgeReachable} winOpenDenied=${denied} wins=${winsBefore}->${winsAfter} csp=${!!csp}`)

    // Hard gates: the things that would be real high-severity holes.
    expect(on(main.contextIsolation) && on(cell.contextIsolation), 'contextIsolation on').toBe(true)
    expect(off(main.nodeIntegration) && off(cell.nodeIntegration), 'nodeIntegration off').toBe(true)
    expect(on(main.webSecurity) && on(cell.webSecurity), 'webSecurity on').toBe(true)
    expect(nodeReachable, 'cell cannot reach Node').toBe(false)
    expect(bridgeReachable, 'cell cannot reach IPC bridge').toBe(false)
    expect(denied && noNativeWindow, 'window.open denied, no native window').toBe(true)
    expect(shellIntact, 'shell window not navigated').toBe(true)
    expect(permsDenied, 'sensitive cell permissions denied by default (#38)').toBe(true)
  } finally {
    await srv.close()
  }
})

test.afterAll(() => {
  appendAuditBlock()
  console.log('[audit] appended Electron security audit section to qa/security-findings.md')
})
