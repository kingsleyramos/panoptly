/**
 * Resilience / fault-injection pass. Deterministic, offline, harness-only — NO
 * app-code changes. Drives the app into failure (renderer crash, dead proxy,
 * endpoint down, network outage, malformed/old session files, disk-write failure)
 * and asserts it degrades gracefully: the main process always keeps responding
 * (no crash / no hang), and data is never silently lost.
 *
 * Findings APPEND to qa/perf-findings.md (the perf pass's file) inside RESIL
 * markers — idempotent across re-runs. Results persist to qa/_resil-acc.jsonl so
 * they survive Playwright's worker-restart-on-failure (several tests fail by
 * design: the app genuinely lacks renderer-crash handling and malformed-restore
 * safety, and those failures ARE the findings).
 *
 * Run: npx playwright test resilience
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, launchBatch, liveCount, waitForLiveExact } from './perf-helpers'
import { nonLoopbackHost, setIpEchoUrl } from './helpers'
import { startIpEchoStub, STUB_ECHO, startTaggingProxy, startContentServer } from './servers'
import {
  crashCellRenderer, stubSaveToBadPath, errorBoxCount, appResponsive,
  verifyCell, verifyAll, countVerifiedDead, loadCell, restoreSession, saveSession,
  cellStatus, waitForStatus, delay,
  installVerifiedSink, getVerified, startToggleServer, deadLoopbackUrl,
  resetAcc, pushMeasure, pushFinding, pushNote, appendFindingsBlock,
  type Finding, type MeasureRow,
} from './resilience-helpers'

const record = (r: MeasureRow): void => pushMeasure(r)
const flag = (f: Finding): void => pushFinding(f)

// ── 1) Renderer crash (render-process-gone) ──────────────────────────────────
test('renderer crash: app survives, other cells unaffected', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  resetAcc() // first test in declaration order — clear the accumulator once
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}?crashme`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}?survivor`)
    await waitForStatus(mainWindow, 'live', 2)

    const crashed = await crashCellRenderer(electronApp, 'crashme')
    await delay(1500)
    const alive = await appResponsive(electronApp)
    const crashedStatus = await cellStatus(mainWindow, 0)
    const survivorStatus = await cellStatus(mainWindow, 1)

    record({ scenario: 'Renderer crash', fault: 'forcefullyCrashRenderer on cell 0', observed: `injected=${crashed}, app responsive=${alive}`, verdict: alive ? 'PASS' : 'FAIL' })
    record({ scenario: 'Renderer crash', fault: '(other cell)', observed: `survivor cell status='${survivorStatus}'`, verdict: survivorStatus === 'live' ? 'PASS' : 'FAIL' })
    const detected = crashedStatus === 'crashed' || crashedStatus === 'dead' || crashedStatus === 'error'
    record({ scenario: 'Renderer crash', fault: '(crashed cell)', observed: `crashed cell status='${crashedStatus}'`, verdict: detected ? 'PASS' : 'FAIL' })

    if (!detected) flag({
      title: 'Renderer crash is undetected — no error state, no relaunch',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `After forcefully crashing a cell's renderer, the cell still reports status='${crashedStatus}' (stale) — no render-process-gone / unresponsive listener, so a crashed cell is indistinguishable from a healthy one.`,
    })

    console.log(`[crash] injected=${crashed} alive=${alive} crashedStatus=${crashedStatus} survivor=${survivorStatus}`)
    expect(crashed, 'a cell renderer was found and crashed').toBe(true)
    expect(alive, 'main process still responds (no freeze/crash)').toBe(true)
    expect(survivorStatus, 'other cell unaffected').toBe('live')
    // #5 — the crashed cell must report a 'crashed' status, not a stale 'live'.
    expect(crashedStatus, 'crashed cell is detected (not stale live)').toBe('crashed')
  } finally {
    await srv.close()
  }
})

// ── 2) Proxy dies mid-session (needs a non-loopback interface) ───────────────
test('proxy dies mid-session: cell goes unreachable, relaunch recovers', async ({ electronApp, mainWindow }) => {
  test.setTimeout(90_000)
  const host = nonLoopbackHost()
  test.skip(!host, 'no non-loopback interface (offline box) — cannot route a cell through the proxy')
  const echo = await startIpEchoStub(STUB_ECHO, host!) // non-loopback ⇒ traffic uses the proxy
  const srv = await startToggleServer()
  let proxy = await startTaggingProxy('ok')
  try {
    await setIpEchoUrl(mainWindow, echo.url)
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, srv.url)
    await waitForStatus(mainWindow, 'live', 1)
    await verifyCell(mainWindow, 0)
    await expect.poll(async () => (await getVerified(mainWindow, 0))?.dead, { timeout: 20_000 }).toBe(false)
    record({ scenario: 'Proxy mid-session', fault: '(baseline)', observed: 'proxy alive → verify dead=false', verdict: 'PASS' })

    // Kill the proxy mid-session, re-verify → should categorize as dead.
    await proxy.close()
    await verifyCell(mainWindow, 0)
    await expect.poll(async () => (await getVerified(mainWindow, 0))?.dead, { timeout: 20_000 }).toBe(true)
    const v = await getVerified(mainWindow, 0)
    const aliveAfterKill = await appResponsive(electronApp)
    record({ scenario: 'Proxy mid-session', fault: 'proxy process closed', observed: `verify dead=true errorType='${v?.errorType}'; app responsive=${aliveAfterKill}`, verdict: v?.dead && aliveAfterKill ? 'PASS' : 'FAIL' })

    // Recovery: a working proxy returns; relaunch the dead slot (the
    // "Relaunch dead proxies" path) → verify recovers.
    proxy = await startTaggingProxy('ok')
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: proxy.hostPort, url: srv.url }], 1, 0)
    await waitForStatus(mainWindow, 'live', 1)
    await verifyCell(mainWindow, 0)
    await expect.poll(async () => (await getVerified(mainWindow, 0))?.dead, { timeout: 20_000 }).toBe(false)
    record({ scenario: 'Proxy mid-session', fault: 'relaunch with restored proxy', observed: 'verify dead=false → recovered', verdict: 'PASS' })

    console.log(`[proxy-death] errorType=${v?.errorType} recovered=ok`)
    expect(aliveAfterKill, 'app responsive after proxy death').toBe(true)
  } finally {
    await proxy.close().catch(() => {})
    await srv.close()
    await echo.close()
  }
})

// ── 3) IP-echo endpoint down → categorized verification error ────────────────
test('ip-echo endpoint down: verification reports a categorized error, UI responsive', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(60_000)
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  const dead = await deadLoopbackUrl() // a refused loopback port
  try {
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, srv.url)
    await waitForStatus(mainWindow, 'live', 1)

    await setIpEchoUrl(mainWindow, dead) // endpoint now unreachable
    await verifyCell(mainWindow, 0)
    await expect.poll(async () => (await getVerified(mainWindow, 0))?.dead, { timeout: 20_000 }).toBe(true)
    const v = await getVerified(mainWindow, 0)
    const alive = await appResponsive(electronApp)
    const categorized = v?.errorType === 'network' || v?.errorType === 'timeout'

    record({ scenario: 'IP-echo down', fault: 'verification endpoint refused', observed: `dead=true errorType='${v?.errorType}' detail='${v?.errorDetail ?? ''}'; responsive=${alive}`, verdict: categorized && alive ? 'PASS' : 'FAIL' })
    if (!categorized) flag({
      title: 'IP-echo failure not categorized',
      severity: 'low', effort: 'S', confidence: 'high',
      detail: `Verification against a refused endpoint produced errorType='${v?.errorType}' (expected 'network' or 'timeout').`,
    })

    console.log(`[echo-down] errorType=${v?.errorType} alive=${alive}`)
    expect(alive, 'UI/main responsive with endpoint down').toBe(true)
    expect(categorized, 'verification error is categorized').toBe(true)
  } finally {
    await srv.close()
  }
})

// ── 4) All network fails, then restored ──────────────────────────────────────
// Modeled via the verification surface (the cells' network probe): with the
// IP-echo endpoint down, every cell's verify fails → unreachable; restore the
// endpoint → every cell recovers. Reliable on loopback (cf. test 3). Also probes
// the page-load surface, which (finding) does NOT reflect a failed navigation.
test('batch network outage then recovery: all cells go unreachable, then recover', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  const dead = await deadLoopbackUrl()
  const N = 3
  let echo2: { url: string; close: () => Promise<void> } | null = null
  try {
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 3)
    await delay(300)
    for (let i = 0; i < N; i++) await launchCell(mainWindow, i, proxy.hostPort, `${srv.url}?c${i}`)
    await waitForStatus(mainWindow, 'live', N)

    // Baseline: network up → all verify OK (fixture IP-echo is live).
    await verifyAll(mainWindow)
    await expect.poll(() => countVerifiedDead(mainWindow, false), { timeout: 20_000 }).toBeGreaterThanOrEqual(N)

    // Outage: the network probe endpoint goes down → every cell unreachable.
    await setIpEchoUrl(mainWindow, dead)
    await verifyAll(mainWindow)
    await expect.poll(() => countVerifiedDead(mainWindow, true), { timeout: 20_000 }).toBeGreaterThanOrEqual(N)
    const aliveDuring = await appResponsive(electronApp)
    record({ scenario: 'Network outage', fault: 'IP-echo endpoint down → verify all cells', observed: `${await countVerifiedDead(mainWindow, true)}/${N} cells unreachable; responsive=${aliveDuring}`, verdict: aliveDuring ? 'PASS' : 'FAIL' })

    // Restore: bring the endpoint back → every cell recovers.
    echo2 = await startIpEchoStub()
    await setIpEchoUrl(mainWindow, echo2.url)
    await verifyAll(mainWindow)
    await expect.poll(() => countVerifiedDead(mainWindow, false), { timeout: 20_000 }).toBeGreaterThanOrEqual(N)
    const recovered = (await countVerifiedDead(mainWindow, false)) >= N
    record({ scenario: 'Network outage', fault: 'endpoint restored → verify all cells', observed: `${await countVerifiedDead(mainWindow, false)}/${N} cells reachable → recovered`, verdict: recovered ? 'PASS' : 'FAIL' })

    // Page-load surface (N2): navigate the live cell to an unreachable URL. The
    // proxy answers 502 for the dead target, so HTTP-status awareness must flip
    // the cell to dead/error rather than leave the stale prior page reading 'live'.
    await loadCell(mainWindow, 0, 'http://panoptly-down.invalid/')
    await expect.poll(() => cellStatus(mainWindow, 0), { timeout: 10_000 }).toMatch(/^(dead|error)$/)
    const plStatus = await cellStatus(mainWindow, 0)
    const reflected = plStatus === 'dead' || plStatus === 'error'
    record({ scenario: 'Failed page load', fault: 'navigate live cell to unreachable URL (proxy 502)', observed: `cell status='${plStatus}'`, verdict: reflected ? 'PASS' : 'FAIL' })
    expect(reflected, 'a failed page load surfaces as dead/error through the proxy (N2)').toBe(true)

    console.log(`[outage] aliveDuring=${aliveDuring} recovered=${recovered} pageLoadStatus=${plStatus}`)
    expect(aliveDuring, 'app responsive during outage').toBe(true)
    expect(recovered, 'all cells recover after network restored').toBe(true)
  } finally {
    await srv.close()
    if (echo2) await echo2.close()
  }
})

// ── 4b) Top-level HTTP error surfaces as a failed load (N2) ───────────────────
// A proxy 502/504 error page (or a server 4xx/5xx) "loads" a document, so the
// did-fail-load path never fires; the cell must still read as failed, not 'live'.
// Deterministic + offline: a loopback content server answers 502 for /http502.
test('failed page load: a top-level HTTP error surfaces as dead (N2)', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const srv = await startContentServer()
  try {
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, '', srv.url) // loopback bypasses the proxy; 200 → live
    await waitForStatus(mainWindow, 'live', 1)

    await loadCell(mainWindow, 0, `${srv.url}http502`) // server answers 502
    await expect.poll(() => cellStatus(mainWindow, 0), { timeout: 10_000 }).toMatch(/^(dead|error)$/)
    const le = await mainWindow.evaluate(async () => {
      const g = await window.panoptly.getGridState()
      return g.cells.find((c) => c.slotIndex === 0)?.loadError ?? null
    })
    const alive = await appResponsive(electronApp)
    record({ scenario: 'Failed page load (HTTP)', fault: 'navigate live cell to a 502 endpoint', observed: `status='${await cellStatus(mainWindow, 0)}', loadError=${JSON.stringify(le)}; responsive=${alive}`, verdict: le?.code === 502 && alive ? 'PASS' : 'FAIL' })
    expect(le?.code, 'loadError carries the HTTP status code (502)').toBe(502)
    expect(alive, 'app responsive after an HTTP-error load').toBe(true)
  } finally {
    await srv.close()
  }
})

// ── 5) Malformed / corrupt session restored ──────────────────────────────────
test('malformed session restore: no crash; flags data loss', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}?a`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}?b`)
    await waitForStatus(mainWindow, 'live', 2)
    const before = await liveCount(mainWindow)

    // Safe-by-construction junk: must NOT crash and must NOT lose the grid. Each
    // either rejects at `file.version` (null) or fails the version check (the rest)
    // BEFORE restoreSessionFile() destroys live state. (NOTE: {version:1} with no
    // layout is NOT safe — it passes the version gate then throws after the wipe;
    // it belongs with the dangerous payload below.)
    const safe: unknown[] = [null, {}, 'not-json', 42]
    let safeOk = true
    for (const bad of safe) {
      await restoreSession(mainWindow, bad).catch(() => {})
      const alive = await appResponsive(electronApp)
      const live = await liveCount(mainWindow)
      if (!alive || live !== before) safeOk = false
    }
    record({ scenario: 'Malformed restore', fault: 'null / {} / string / number', observed: `app responsive & grid intact (${before} cells) across ${safe.length} payloads = ${safeOk}`, verdict: safeOk ? 'PASS' : 'FAIL' })

    // Dangerous: a version:1 file with a bad layout. restoreSessionFile()
    // destroyAllActive()s BEFORE it indexes file.layout.columnWeights, so it
    // wipes the live grid and then throws — data loss.
    await restoreSession(mainWindow, { version: 1, layout: null, mobileEmulation: false, cells: [] }).catch(() => {})
    const aliveAfter = await appResponsive(electronApp)
    const liveAfter = await liveCount(mainWindow)
    const dataLost = liveAfter < before
    record({ scenario: 'Malformed restore', fault: '{version:1, layout:null}', observed: `app responsive=${aliveAfter}; live cells ${before} → ${liveAfter}${dataLost ? ' (GRID WIPED)' : ''}`, verdict: dataLost ? 'FAIL' : 'PASS' })

    if (dataLost) flag({
      title: 'Malformed session restore destroys the working grid (data loss)',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `restoreSessionFile() (src/main/index.ts:1034) calls destroyAllActive() + clears parked/creds BEFORE it dereferences file.layout.columnWeights (1041). A malformed version:1 file (e.g. layout:null) therefore tears down ${before} live cell(s) and THEN throws, leaving an empty grid (${liveAfter} cells) — the working session is lost with no confirmation or undo. Validate the file (and clone layout/cells) before mutating live state. Related: loadSession()'s JSON.parse (1138) is also uncaught, though dialog-gated.`,
    })
    pushNote('loadSession() JSON.parse at src/main/index.ts:1138 is uncaught (would reject the SESSION_LOAD invoke on a corrupt .json) — not exercised here because it is behind a native file-open dialog; found by inspection.')

    console.log(`[malformed] safeOk=${safeOk} before=${before} after=${liveAfter} dataLost=${dataLost}`)
    expect(aliveAfter, 'main process survives malformed restore (no crash)').toBe(true)
    expect(safeOk, 'safe junk neither crashes nor wipes the grid').toBe(true)
    // #2 fix: a malformed version:1 file must be validated BEFORE live state is
    // torn down, so the working grid survives a bad restore (no silent data loss).
    expect(liveAfter, 'malformed version:1 restore must not destroy the working grid').toBe(before)
  } finally {
    await srv.close()
  }
})

// ── 6) Old / previous-schema session file ────────────────────────────────────
test('old-schema session restore: rejected gracefully, grid preserved', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(60_000)
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}?x`)
    await waitForStatus(mainWindow, 'live', 1)
    const before = await liveCount(mainWindow)

    const oldFile = { version: 0, layout: { columnWeights: [1, 1], rowWeights: [1] }, mobileEmulation: false, cells: [] }
    const newerFile = { version: 2, layout: { columnWeights: [1], rowWeights: [1] }, mobileEmulation: false, cells: [] }
    const r0 = await restoreSession(mainWindow, oldFile).catch(() => 'threw')
    const r2 = await restoreSession(mainWindow, newerFile).catch(() => 'threw')
    const alive = await appResponsive(electronApp)
    const after = await liveCount(mainWindow)
    const graceful = r0 === false && r2 === false && after === before && alive

    record({ scenario: 'Old-schema restore', fault: 'version:0 and version:2 files', observed: `restore returned ${r0}/${r2}; grid ${before}→${after}; responsive=${alive}`, verdict: graceful ? 'PASS' : 'FAIL' })
    pushNote('No version-migration path exists: restoreSessionFile() rejects any version≠1 (src/main/index.ts:1035) by returning false BEFORE destroying state, so old/newer files degrade safely (no migration, no data loss). loadSession surfaces "Unsupported session file version."')

    console.log(`[old-schema] r0=${r0} r2=${r2} before=${before} after=${after} graceful=${graceful}`)
    expect(alive, 'responsive after old-schema restore').toBe(true)
    expect(after, 'grid preserved (version check precedes teardown)').toBe(before)
  } finally {
    await srv.close()
  }
})

// ── 7) Disk-write failure on Save ────────────────────────────────────────────
test('save disk-write failure: working grid preserved; flags silent failure', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(60_000)
  const srv = await startToggleServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}?s0`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}?s1`)
    await waitForStatus(mainWindow, 'live', 2)
    const before = await liveCount(mainWindow)

    await stubSaveToBadPath(electronApp) // showSaveDialog → unwritable path; capture showErrorBox
    await saveSession(mainWindow).catch(() => {}) // writeFile ENOENT → SESSION_SAVE rejects
    await delay(500)
    const alive = await appResponsive(electronApp)
    const after = await liveCount(mainWindow)
    const errs = await errorBoxCount(electronApp)
    const dataIntact = after === before
    const surfaced = errs > 0

    record({ scenario: 'Save disk failure', fault: 'writeFile ENOENT (unwritable path)', observed: `app responsive=${alive}; grid ${before}→${after} (intact=${dataIntact})`, verdict: alive && dataIntact ? 'PASS' : 'FAIL' })
    record({ scenario: 'Save disk failure', fault: '(error surfaced to user?)', observed: `${errs} error dialog(s) shown`, verdict: surfaced ? 'PASS' : 'FAIL' })

    if (!surfaced) flag({
      title: 'Failed Save fails silently (no error surfaced)',
      severity: 'medium', effort: 'S', confidence: 'high',
      detail: `saveSession() (src/main/index.ts:1097) awaits writeFile (1123) with no try/catch and no dialog.showErrorBox — when the write fails (disk full / read-only / bad path) the SESSION_SAVE invoke rejects but the user sees nothing, so they may believe the session was saved when it was not. The in-memory grid is NOT mutated by save (no data loss — that half is fine), but the silent failure is a data-trust risk. Wrap the write in try/catch and surface an error dialog.`,
    })

    console.log(`[save-fail] alive=${alive} before=${before} after=${after} errs=${errs}`)
    expect(alive, 'main process survives a failed save (no crash)').toBe(true)
    expect(dataIntact, 'failed save does not lose the working grid').toBe(true)
    // #9 fix: a failed write must not fail silently — the user is told.
    expect(surfaced, 'a failed save surfaces an error dialog to the user').toBe(true)
  } finally {
    await srv.close()
  }
})

test.afterAll(() => {
  appendFindingsBlock()
  console.log('[resil] appended Resilience section to qa/perf-findings.md')
})
