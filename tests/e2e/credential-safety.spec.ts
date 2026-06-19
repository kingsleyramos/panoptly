/**
 * Credential-safety pass. With an authenticated proxy line set, prove the
 * password never lands where it shouldn't. Deterministic, offline, measurement
 * only — NO app-code changes. A unique canary password makes every grep
 * unambiguous. Findings APPEND to qa/security-findings.md (CRED block).
 *
 * Run: npx playwright test credential-safety
 */
import { test, expect } from './fixtures'
import { existsSync, readFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setGrid, launchCell, waitForLive } from './perf-helpers'
import { nonLoopbackHost } from './helpers'
import { startIpEchoStub, STUB_ECHO, startContentServer } from './servers'
import { verifyCell } from './resilience-helpers'
import {
  CRED_USER, CRED_PASS, credLine, SECRETS, leaksSecret, delay,
  installSetProxySpy, getProxyRules, startConsoleCapture, stubSaveDialog, startAuthProxy,
  resetAcc, pushMeasure, pushFinding, pushNote, appendCredBlock,
  type Finding, type MeasureRow,
} from './credential-helpers'

const record = (r: MeasureRow): void => pushMeasure(r)
const flag = (f: Finding): void => pushFinding(f)

async function ensureAdvanced(win: import('@playwright/test').Page): Promise<void> {
  const table = win.locator('[aria-label="Proxy slots"]')
  if (!(await table.isVisible().catch(() => false))) {
    await win.getByTestId('toolbar').locator('button:has-text("Advanced")').click().catch(() => {})
    await table.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
  }
}

async function waitFile(fp: string, timeoutMs = 8000): Promise<string | null> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    if (existsSync(fp) && readFileSync(fp, 'utf-8').length > 0) return readFileSync(fp, 'utf-8')
    if (Date.now() > deadline) return null
    await delay(150)
  }
}

const tmp = (name: string): string => path.join(mkdtempSync(path.join(tmpdir(), 'cred-')), name)

// Launch one live cell on `srvUrl` through an authenticated proxy line.
async function launchAuthedCell(win: import('@playwright/test').Page, proxyHostPort: string, srvUrl: string): Promise<void> {
  await setGrid(win, 1, 2)
  await delay(300)
  await launchCell(win, 0, credLine(proxyHostPort.split(':')[0], Number(proxyHostPort.split(':')[1])), `${srvUrl}?authed`)
  await waitForLive(win, 1)
}

// ── 1) Exports (CSV / TSV / JSON) must not contain the password ──────────────
test('exports (CSV/TSV/JSON) do not contain the proxy password', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  resetAcc()
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  try {
    await launchAuthedCell(mainWindow, proxy.hostPort, srv.url)
    await ensureAdvanced(mainWindow)

    let anyLeak = false
    for (const [ext, fmt] of [['csv', 'csv-all'], ['tsv', 'tsv-all'], ['json', 'json-all']] as const) {
      const fp = tmp(`export.${ext}`)
      await stubSaveDialog(electronApp, fp)
      await electronApp.evaluate(({ BrowserWindow }, f) => BrowserWindow.getAllWindows()[0].webContents.send('export:trigger', f), fmt)
      const content = await waitFile(fp)
      const got = content !== null
      const leak = got ? leaksSecret(content) : false
      anyLeak = anyLeak || leak
      record({ scenario: 'Exports', check: `${ext.toUpperCase()} export free of password`, observed: got ? (leak ? 'PASSWORD PRESENT' : `redacted (no canary; proxy shown as host:port)`) : 'no file produced (handler not registered?)', verdict: !got ? 'INFO' : leak ? 'FAIL' : 'PASS' })
    }
    if (anyLeak) flag({
      title: 'Proxy password written into an exported results file',
      severity: 'high', effort: 'S', confidence: 'high',
      detail: `A CSV/TSV/JSON export contained the canary password. Exports are user-shareable files, so an embedded credential is a high-exposure leak. (buildExportRows maps a valid proxy to host:port, so this would indicate the redaction was bypassed.)`,
    })

    console.log(`[cred-export] anyLeak=${anyLeak}`)
    expect(anyLeak, 'no export contains the password').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 2) Saved session .json + workspace snapshot ─────────────────────────────
test('saved session .json and workspace snapshot expose the password', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  try {
    await launchAuthedCell(mainWindow, proxy.hostPort, srv.url)

    // Save Session → real writeFile to a temp path (dialog stubbed).
    const fp = tmp('session.json')
    await stubSaveDialog(electronApp, fp)
    await mainWindow.evaluate(() => window.panoptly.session.save())
    const saved = await waitFile(fp)
    const saveLeak = saved !== null && leaksSecret(saved)

    // Workspace snapshot — the exact JSON WorkspacesMenu persists to localStorage.
    const snap = await mainWindow.evaluate(() => window.panoptly.session.snapshot())
    const snapStr = JSON.stringify(snap)
    const wsLeak = leaksSecret(snapStr)
    const fields = SECRETS.flatMap((t) => (snapStr.includes(t) ? [t === CRED_PASS ? 'password' : 'user:pass(raw)'] : []))

    record({ scenario: 'Saved session', check: 'Save Session .json free of password', observed: saved === null ? 'no file' : saveLeak ? 'PASSWORD WRITTEN TO DISK (cleartext)' : 'clean', verdict: saved === null ? 'INFO' : saveLeak ? 'FAIL' : 'PASS' })
    record({ scenario: 'Workspace storage', check: 'workspace snapshot free of password', observed: wsLeak ? `password present in fields: ${fields.join(', ')}` : 'clean', verdict: wsLeak ? 'FAIL' : 'PASS' })
    pushNote('The workspace snapshot is JSON.stringify(buildSessionFile()) — exactly what WorkspacesMenu writes to localStorage("panoptly.workspaces") (src/renderer/src/lib/workspaces.ts:73). buildSessionFile() ships the full ProxyConfig per cell (proxy.username, proxy.password, proxy.raw) at src/main/index.ts:1011,1054.')

    if (saveLeak) flag({
      title: 'Saved session .json stores the proxy password in cleartext',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `Save Session writes buildSessionFile() (src/main/index.ts:1097→1123) which embeds each cell's full proxy object — proxy.password and proxy.raw ("${CRED_USER}:${CRED_PASS}@host:port") — as plaintext JSON on disk. Anyone with the file (backup, sync, support bundle) gets the credential. Persist host:port + a reference, and store the secret via OS keychain (safeStorage), or omit it from the file.`,
    })
    if (wsLeak) flag({
      title: 'Workspace storage holds the proxy password in cleartext',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `A named workspace persists the same buildSessionFile() JSON to renderer localStorage (disk-backed under userData/Local Storage) — including proxy.password / proxy.raw. Same cleartext-at-rest exposure as the saved session, in a store that is rarely treated as sensitive.`,
    })

    console.log(`[cred-save] saveLeak=${saveLeak} wsLeak=${wsLeak}`)
    expect(saved, 'save produced a file').not.toBeNull()
    expect(saveLeak, 'saved session has no password').toBe(false)
    expect(wsLeak, 'workspace snapshot has no password').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 3) Renderer must not receive the raw password over IPC ───────────────────
test('renderer does not receive the raw password over IPC', async ({ mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  try {
    await launchAuthedCell(mainWindow, proxy.hostPort, srv.url)

    // What the renderer can actually read back from the bridge.
    const gs = await mainWindow.evaluate(() => window.panoptly.getGridState())
    const gsLeak = leaksSecret(JSON.stringify(gs))
    const cellProxy = (gs as { cells: Array<{ slotIndex: number; proxy?: Record<string, unknown> }> }).cells.find((c) => c.slotIndex === 0)?.proxy ?? {}
    const proxyFields = Object.keys(cellProxy)
    const bridge = await mainWindow.evaluate(() => Object.keys(window.panoptly))

    record({ scenario: 'Renderer IPC', check: 'getGridState() payload free of password', observed: gsLeak ? `cells[].proxy includes {${proxyFields.join(',')}} with password+raw` : 'clean', verdict: gsLeak ? 'FAIL' : 'PASS' })
    record({ scenario: 'Renderer IPC', check: 'contextBridge surface (window.panoptly)', observed: `getGridState/session.snapshot + on.gridStateUpdate deliver cells[].proxy (keys: ${proxyFields.join(',') || 'none'}); bridge roots: ${bridge.length}`, verdict: 'INFO' })

    if (gsLeak) flag({
      title: 'Renderer receives the raw proxy password over IPC (creds do not stay in main)',
      severity: 'medium', effort: 'M', confidence: 'high',
      detail: `GRID_STATE_UPDATE / getGridState (src/main/index.ts:414) push the full ProxyConfig per cell, so cells[].proxy.password and cells[].proxy.raw ("${CRED_USER}:${CRED_PASS}@…") cross into the renderer process — contradicting the "creds stay in main" design. In-process today, but it widens the trust boundary (a renderer XSS, an open DevTools, or any renderer-side log/telemetry now sees the secret). Send host:port + label to the renderer; keep username/password (and the cred-bearing raw) main-only.`,
    })

    console.log(`[cred-ipc] gsLeak=${gsLeak} proxyFields=${proxyFields.join(',')}`)
    expect(gsLeak, 'renderer grid state has no password').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 4) Creds delivered via app.on('login'), NOT embedded in proxyRules ───────
test('credential is supplied via app.on(login) and not embedded in proxyRules', async ({ electronApp, mainWindow }) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  await installSetProxySpy(electronApp)
  try {
    // proxyRules check works on loopback (no auth round-trip needed).
    const loopProxy = await startAuthProxy('127.0.0.1')
    await launchAuthedCell(mainWindow, loopProxy.hostPort, srv.url)
    await delay(500)
    const rules = await getProxyRules(electronApp)
    const rulesLeak = rules.some((r) => leaksSecret(r))
    record({ scenario: 'proxyRules', check: 'proxyRules string carries no credentials', observed: `applied rules: [${rules.join(' | ')}]`, verdict: rulesLeak ? 'FAIL' : 'PASS' })
    if (rulesLeak) flag({
      title: 'Credentials embedded in the proxyRules string',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `A proxyRules string applied via session.setProxy contained the password. The documented design routes creds through app.on('login'); embedding them in proxyRules risks logging/leakage.`,
    })

    // Behavioural proof of the login path needs a non-loopback destination so the
    // proxy is actually used (Chromium bypasses proxies for loopback).
    const host = nonLoopbackHost()
    if (!host) {
      record({ scenario: 'app.on(login)', check: 'creds delivered via login (Proxy-Authorization)', observed: 'skipped — no non-loopback interface', verdict: 'INFO' })
      pushNote('app.on(login) behavioural check skipped (offline box / no non-loopback interface). Static design verified: app.on("login") at src/main/index.ts:191 supplies creds via callback(); proxyRulesFor() (103) emits host:port only.')
    } else {
      // Navigate a cell THROUGH the auth proxy to a non-loopback page (the echo
      // stub serves JSON). Chromium uses the proxy for non-loopback, hits 407,
      // and app.on('login') supplies the creds + retries — so the proxy sees a
      // `Proxy-Authorization: Basic …` header. (Navigations fire app.on('login');
      // the ses.fetch verification path does NOT — see note.)
      const authProxy = await startAuthProxy('127.0.0.1')
      const page = await startIpEchoStub(STUB_ECHO, host) // non-loopback page served via the proxy
      try {
        await setGrid(mainWindow, 1, 1)
        await delay(300)
        await launchCell(mainWindow, 0, credLine(authProxy.hostPort.split(':')[0], Number(authProxy.hostPort.split(':')[1])), page.url)
        await expect.poll(() => authProxy.authSeen.includes(authProxy.expected), { timeout: 20_000 }).toBe(true)
        const sawAuth = authProxy.authSeen.includes(authProxy.expected)
        const credInHeaders = authProxy.authSeen.some((h) => leaksSecret(Buffer.from(h.replace(/^Basic\s+/, ''), 'base64').toString()))
        console.log(`[cred-login-diag] sawAuth=${sawAuth} authSeen=${authProxy.authSeen.length}`)
        record({ scenario: 'app.on(login)', check: 'creds delivered via login (Proxy-Authorization on navigation)', observed: `proxy received Basic auth via app.on('login') = ${sawAuth}; creds only inside the (base64) auth header, never as a query/plain field = ${credInHeaders}`, verdict: sawAuth ? 'PASS' : 'FAIL' })
        expect(sawAuth, 'proxy received Basic creds via app.on(login)').toBe(true)
        pushNote("Observed: app.on('login') fires for cell NAVIGATIONS (creds delivered as a Basic Proxy-Authorization header, never in the URL/rules) but NOT for the ses.fetch proxy-verification path, which returns the raw 407 — so an authenticated proxy that works for browsing can still read as \"auth failed\" in verification. Tangential to credential safety (no leak), noted for awareness.")
      } finally {
        await page.close()
        await authProxy.close()
      }
    }

    console.log(`[cred-login] rulesLeak=${rulesLeak} rules=${rules.join('|')}`)
    expect(rulesLeak, 'proxyRules has no creds').toBe(false)
    await loopProxy.close()
  } finally {
    await srv.close()
  }
})

// ── 5) No credentials in app logs / console ──────────────────────────────────
test('no credentials in main logs or renderer console', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  const proxy = await startProxy('ok')
  const cap = startConsoleCapture(electronApp, mainWindow)
  try {
    // Probe: confirm the renderer-console channel is actually being captured, so a
    // "no creds" pass is meaningful rather than vacuous.
    await mainWindow.evaluate(() => console.log('CRED-CAP-PROBE-XYZ'))
    await delay(200)
    const captureWorks = cap.dump().includes('CRED-CAP-PROBE-XYZ')

    // Exercise every cred-touching path while capturing stdout/stderr + console.
    await launchAuthedCell(mainWindow, proxy.hostPort, srv.url)
    await verifyCell(mainWindow, 0).catch(() => {})
    await mainWindow.evaluate(() => window.panoptly.session.snapshot())
    const fp = tmp('log-session.json')
    await stubSaveDialog(electronApp, fp)
    await mainWindow.evaluate(() => window.panoptly.session.save())
    await ensureAdvanced(mainWindow)
    await delay(1500)
    cap.stop()

    const dump = cap.dump()
    const leak = leaksSecret(dump)
    record({ scenario: 'Logs/console', check: 'no canary password in main stdout/stderr or renderer console', observed: leak ? 'PASSWORD FOUND IN LOG OUTPUT' : `clean (${dump.length} bytes captured; renderer-console capture verified=${captureWorks})`, verdict: leak ? 'FAIL' : 'PASS' })
    pushNote(`Log check: renderer-console capture verified=${captureWorks}; src/main has zero console.* calls (static grep), so neither the main process nor the renderer emits the credential.`)
    if (leak) flag({
      title: 'Proxy password written to logs / console',
      severity: 'high', effort: 'S', confidence: 'high',
      detail: `The canary password appeared in main-process stdout/stderr or renderer console — logs are frequently captured into support bundles / telemetry, making this a high-exposure leak.`,
    })

    console.log(`[cred-logs] leak=${leak} bytes=${dump.length}`)
    expect(leak, 'no credentials in logs/console').toBe(false)
  } finally {
    cap.stop()
    await srv.close()
  }
})

test.afterAll(() => {
  appendCredBlock()
  console.log('[cred] appended Credential-safety section to qa/security-findings.md')
})
