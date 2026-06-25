/**
 * Round-2 store / new-code-path resilience + perf pass. Deterministic, offline,
 * harness-only — NO app-code changes. Exercises the persistence surfaces that
 * landed with backlog "A" and were NOT covered by the Round-1 perf/resilience
 * passes: the main-owned workspace store, the proxy-pool store, the OS-keychain
 * credential store (safeStorage), and the missing-creds / reopen-on-startup
 * restore path.
 *
 * Two kinds of check:
 *  • FAULT INJECTION — corrupt the on-disk store files, take the keychain away,
 *    feed malformed shared imports, reopen with a missing pool/credential; assert
 *    the main process keeps responding and never loses or leaks data.
 *  • MEMORY/CPU SAMPLING — drive the new code paths in a tight loop and confirm
 *    they don't leak main-process memory (the stores are read with readFileSync
 *    on every call, so a hot loop is the worst case).
 *
 * Findings/measurements are recorded to qa/_store-acc.jsonl AND console-logged
 * with a `[store]` prefix; the analysis doc (qa/round2/perf-findings.md) folds
 * them in. The accumulator survives Playwright's worker-restart-on-failure, like
 * the perf/resilience passes.
 *
 * Run: npx playwright test store-resilience
 */
import { test, expect } from './fixtures'
import { sample, delay } from './perf-helpers'
import { appResponsive } from './resilience-helpers'
import type { ElectronApplication, Page } from '@playwright/test'
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

// ── on-disk accumulator (mirrors perf/resilience passes) ─────────────────────
const ACC = join(process.cwd(), 'qa', '_store-acc.jsonl')
const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const push = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
const measure = (scenario: string, observed: string, verdict: 'PASS' | 'FAIL' | 'INFO'): void =>
  push('measure', { scenario, observed, verdict })
const finding = (f: Record<string, unknown>): void => push('finding', f)

// ── helpers over the renderer IPC bridge + main process ──────────────────────
const userDataDir = (app: ElectronApplication): Promise<string> =>
  app.evaluate(({ app }) => app.getPath('userData'))

const listWorkspaces = (w: Page): Promise<unknown[]> =>
  w.evaluate(() => window.panoptly.workspace.list())
const saveWorkspace = (w: Page, name: string): Promise<unknown[]> =>
  w.evaluate(async (n) => window.panoptly.workspace.save(n, await window.panoptly.session.snapshot()), name)
const listPools = (w: Page): Promise<unknown[]> =>
  w.evaluate(() => window.panoptly.proxyPool.list())
const savePool = (w: Page, name: string, proxies: string[]): Promise<unknown[]> =>
  w.evaluate((a) => window.panoptly.proxyPool.save(a.name, a.proxies), { name, proxies })
const snapshot = (w: Page): Promise<unknown> =>
  w.evaluate(() => window.panoptly.session.snapshot())
const restore = (w: Page, file: unknown): Promise<boolean> =>
  w.evaluate((f) => window.panoptly.session.restore(f as never), file)
const missingCreds = (w: Page): Promise<Array<{ host: string; port: number; username: string }>> =>
  w.evaluate(() => window.panoptly.proxy.missingCreds())
const setCred = (w: Page, host: string, port: number, user: string, pass: string): Promise<void> =>
  w.evaluate((a) => window.panoptly.proxy.setCred(a.host, a.port, a.user, a.pass), { host, port, user, pass })
const getLast = (w: Page): Promise<unknown> =>
  w.evaluate(() => window.panoptly.session.getLast())

/** Force `safeStorage.isEncryptionAvailable()` to report `want` in the main process. */
const stubKeychain = (app: ElectronApplication, want: boolean): Promise<void> =>
  app.evaluate(({ safeStorage }, w) => {
    ;(safeStorage as unknown as { isEncryptionAvailable: () => boolean }).isEncryptionAvailable = () => w
  }, want)

// A valid version:1 SessionFile holding one PARKED cell whose proxy carries a
// username but NO password — i.e. a workspace shared from another machine, or a
// reopen-on-startup whose keychain entry is gone ("missing pool/credential").
const sharedSessionFile = (host = '203.0.113.9', port = 8080, username = 'shareduser'): unknown => ({
  version: 1,
  layout: { columnWeights: [1], rowWeights: [1], gap: 8 },
  mobileEmulation: false,
  cells: [
    {
      id: 'cell-0',
      slotIndex: 0,
      state: 'parked',
      partition: `cell-0-${Date.now()}`,
      persistent: false,
      url: 'https://example.com/',
      proxy: { host, port, username, raw: `${host}:${port}`, valid: true },
    },
  ],
})

// ── 1) Corrupt workspace store file ──────────────────────────────────────────
test('corrupt workspaces.json: list degrades to empty, save recovers, no crash', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  resetAcc() // first test in declaration order
  const dir = await userDataDir(electronApp)
  const file = join(dir, 'workspaces.json')

  // Truncated / non-JSON / wrong-shape — all must load as [] (try/catch in store).
  for (const junk of ['{ this is not json', '', '42', '"a string"', '{"not":"an array"}']) {
    writeFileSync(file, junk, 'utf-8')
    const list = await listWorkspaces(mainWindow)
    const alive = await appResponsive(electronApp)
    expect(Array.isArray(list), `corrupt workspaces.json (${JSON.stringify(junk).slice(0, 20)}) yields a list`).toBe(true)
    expect(list.length, 'corrupt store reads as empty (no throw)').toBe(0)
    expect(alive, 'app responsive after corrupt workspace read').toBe(true)
  }
  // A subsequent save overwrites the corrupt file and round-trips.
  const after = await saveWorkspace(mainWindow, 'recovered')
  const reread = await listWorkspaces(mainWindow)
  expect(after.length, 'save recovers from a corrupt store').toBe(1)
  expect(reread.length, 'recovered store re-reads').toBe(1)

  measure('Corrupt workspaces.json', '5 malformed payloads → list=[] each; save overwrites & round-trips; app responsive', 'PASS')
  console.log('[store] corrupt-workspace: degraded-to-empty + recovered OK')
})

// ── 2) Corrupt proxy-pool store file ─────────────────────────────────────────
test('corrupt proxy-pools.json: list degrades to empty, save recovers, no crash', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const dir = await userDataDir(electronApp)
  const file = join(dir, 'proxy-pools.json')

  for (const junk of ['<<<corrupt', '', 'null', '{"id":1}']) {
    writeFileSync(file, junk, 'utf-8')
    const list = await listPools(mainWindow)
    const alive = await appResponsive(electronApp)
    expect(Array.isArray(list) && list.length === 0, 'corrupt pool store reads empty').toBe(true)
    expect(alive, 'app responsive after corrupt pool read').toBe(true)
  }
  const after = await savePool(mainWindow, 'recovered', ['1.2.3.4:8080'])
  expect(after.length, 'save recovers from a corrupt pool store').toBe(1)

  measure('Corrupt proxy-pools.json', '4 malformed payloads → list=[] each; save recovers; app responsive', 'PASS')
  console.log('[store] corrupt-pool: degraded-to-empty + recovered OK')
})

// ── 3) Keychain unavailable: no cleartext on disk, no crash ──────────────────
test('keychain unavailable: credentialed pool save writes no cleartext, app responsive', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const dir = await userDataDir(electronApp)
  const encFile = join(dir, 'proxy-credentials.enc')
  const poolFile = join(dir, 'proxy-pools.json')

  await stubKeychain(electronApp, false) // simulate a box with no DPAPI/Keychain/libsecret
  // Saving a pool with a CREDENTIALED line routes through resolveProxyCreds →
  // rememberCred → persist(); persist() must refuse to write cleartext.
  const pools = await savePool(mainWindow, 'creds', ['secretuser:secretpass@example.com:8080'])
  await delay(300)
  const alive = await appResponsive(electronApp)

  const encExists = existsSync(encFile)
  const poolText = existsSync(poolFile) ? readFileSync(poolFile, 'utf-8') : ''
  const leakedPw = poolText.includes('secretpass')

  expect(alive, 'app responsive with keychain unavailable').toBe(true)
  expect(pools.length, 'pool still saved (endpoint-only) without a keychain').toBe(1)
  expect(encExists, 'no encrypted cred file written when keychain is unavailable').toBe(false)
  expect(leakedPw, 'password is NOT written to the pool file in cleartext').toBe(false)

  measure('Keychain unavailable', `pool saved=${pools.length>0}; .enc written=${encExists}; cleartext-pw-in-pool=${leakedPw}; responsive=${alive}`, !encExists && !leakedPw && alive ? 'PASS' : 'FAIL')
  if (encExists || leakedPw) finding({
    title: 'Keychain-unavailable path leaks credentials to disk',
    severity: 'high', effort: 'S', confidence: 'high',
    detail: `With safeStorage.isEncryptionAvailable() forced false, a credentialed pool save produced encFile=${encExists}, cleartext-pw-in-pool=${leakedPw} — credStore.persist() should no-op without a backend.`,
  })
  console.log(`[store] keychain-unavailable: enc=${encExists} leak=${leakedPw} responsive=${alive}`)
  await stubKeychain(electronApp, true) // restore for any later test in this worker
})

// ── 3b) Startup notices reflect a missing credential store (N23) ─────────────
test('startup notices report when no OS credential store is available', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const get = (): Promise<{ settingsReset: boolean; credStoreUnavailable: boolean }> =>
    mainWindow.evaluate(() => window.panoptly.getStartupNotices())

  await stubKeychain(electronApp, true)
  const present = await get()
  expect(present.credStoreUnavailable, 'credential store reported available when present').toBe(false)

  await stubKeychain(electronApp, false)
  const absent = await get()
  expect(absent.credStoreUnavailable, 'credential store reported unavailable when absent').toBe(true)

  // The fixture seeds a valid settings.json, so the reset notice stays false.
  expect(absent.settingsReset, 'no settings-reset notice on a clean launch').toBe(false)

  measure('Startup notices (N23)', `credStoreUnavailable present=${present.credStoreUnavailable} absent=${absent.credStoreUnavailable}; settingsReset=${absent.settingsReset}`, !present.credStoreUnavailable && absent.credStoreUnavailable ? 'PASS' : 'FAIL')
  console.log(`[store] startup-notices: present=${present.credStoreUnavailable} absent=${absent.credStoreUnavailable} reset=${absent.settingsReset}`)
  await stubKeychain(electronApp, true) // restore for later tests in this worker
})

// ── 4) Malformed shared pool import ──────────────────────────────────────────
test('malformed shared pool import: junk lines tolerated, no crash, bounded cost', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  // Garbage / partial / empty lines must not throw — unparseable lines are kept
  // verbatim (there is no secret to extract), parseable ones are redacted.
  const junk = ['not a proxy', '', '   ', '::::', 'host:notaport', 'http://', '999.999.999.999:99999', 'a'.repeat(5000)]
  const saved = await savePool(mainWindow, 'junkimport', junk)
  const alive1 = await appResponsive(electronApp)
  expect(Array.isArray(saved) && saved.length >= 1, 'malformed import does not throw').toBe(true)
  expect(alive1, 'app responsive after malformed import').toBe(true)

  // A large import: redactLines parses + resolveProxyCreds() each line on the MAIN
  // thread (synchronous). Time it to expose any pathological main-thread stall.
  const big = Array.from({ length: 1000 }, (_, i) => `user${i}:pass${i}@10.0.${(i >> 8) & 255}.${i & 255}:8080`)
  const t0 = Date.now()
  const bigSaved = await savePool(mainWindow, 'bigimport', big)
  const ms = Date.now() - t0
  const alive2 = await appResponsive(electronApp)
  expect(Array.isArray(bigSaved), '1000-line import completes').toBe(true)
  expect(alive2, 'app responsive after 1000-line import').toBe(true)

  measure('Malformed pool import', `8 junk lines tolerated (no throw); 1000-line credentialed import in ${ms}ms; responsive=${alive2}`, 'INFO')
  if (ms > 2000) finding({
    title: 'Large credentialed pool import blocks the main thread',
    severity: 'low', effort: 'M', confidence: 'medium',
    detail: `A 1000-line credentialed pool import took ${ms}ms — savePool→redactLines parses and encrypts each line synchronously on the main thread (proxyPoolStore.ts), so a big provider paste freezes the UI for that long. Batch the keychain writes / move off the main thread if large imports are expected.`,
  })
  console.log(`[store] malformed-import: junk OK; 1000-line import=${ms}ms responsive=${alive2}`)
})

// ── 5) Reopen with missing pool/credential (shared workspace) ────────────────
test('reopen with missing credential: restore parks the cell, prompts for the missing password', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const file = sharedSessionFile()
  const ok = await restore(mainWindow, file)
  await delay(300)
  const alive = await appResponsive(electronApp)
  const snap = (await snapshot(mainWindow)) as { cells: Array<{ state: string }> }
  const parked = snap.cells.filter((c) => c.state === 'parked').length
  const needs = await missingCreds(mainWindow)
  const flagged = needs.some((n) => n.username === 'shareduser')

  expect(ok, 'a valid shared file restores (true)').toBe(true)
  expect(alive, 'app responsive after shared restore').toBe(true)
  expect(parked, 'shared cell comes back PARKED (does not auto-navigate)').toBe(1)
  expect(flagged, 'the password-less proxy is reported as a missing credential').toBe(true)

  // Re-entering the password clears the prompt (the reopen-recovery path).
  await setCred(mainWindow, '203.0.113.9', 8080, 'shareduser', 'reentered')
  const after = await missingCreds(mainWindow)
  expect(after.some((n) => n.username === 'shareduser'), 'missing-cred clears after re-entry').toBe(false)

  measure('Reopen missing credential', `restore=parked(${parked}); flagged-missing=${flagged}; cleared-after-reentry=${!after.some((n)=>n.username==='shareduser')}; responsive=${alive}`, 'PASS')
  console.log(`[store] reopen-missing-cred: parked=${parked} flagged=${flagged} cleared=${!after.some((n)=>n.username==='shareduser')}`)
})

// ── 6) Corrupt last-session.json on reopen-on-startup ────────────────────────
test('corrupt last-session snapshot: getLast returns null (clean start), no crash', async ({ electronApp, mainWindow }) => {
  test.setTimeout(60_000)
  const dir = await userDataDir(electronApp)
  // Enable restore-on-startup so readLastSession actually reads the file (it
  // returns null early when the setting is off), then corrupt the snapshot the
  // reopen path consumes (userData/last-session.json).
  await mainWindow.evaluate(() => window.panoptly.settings.set({ restoreOnStartup: true })).catch(() => {})
  const lastPath = join(dir, 'last-session.json')
  writeFileSync(lastPath, '{ truncated', 'utf-8')
  const last = await getLast(mainWindow).catch(() => 'threw')
  const alive = await appResponsive(electronApp)
  // null (corrupt → clean start) or a valid object are both acceptable; a thrown
  // invoke is NOT — readLastSession must swallow the parse error.
  expect(last !== 'threw', 'getLast never rejects on a corrupt snapshot').toBe(true)
  expect(alive, 'app responsive after corrupt last-session read').toBe(true)

  measure('Corrupt last-session', `getLast=${last === null ? 'null (clean start)' : 'object/handled'}; never threw; responsive=${alive}`, 'PASS')
  console.log(`[store] corrupt-last-session: threw=${last === 'threw'} responsive=${alive}`)
})

// ── 7) Store operations don't leak main-process memory ───────────────────────
test('repeated store operations do not leak main-process memory', async ({ electronApp, mainWindow }) => {
  test.setTimeout(120_000)
  const QUICK = process.env.PERF_QUICK === '1'
  const ITERS = QUICK ? 40 : 200
  // Seed a workspace + pool so list() has real content to (re)read each call.
  await saveWorkspace(mainWindow, 'leakcheck')
  await savePool(mainWindow, 'leakcheck', ['1.2.3.4:8080', 'user:pass@5.6.7.8:9090'])
  await delay(500)
  const base = await sample(electronApp)

  for (let i = 0; i < ITERS; i++) {
    await snapshot(mainWindow)
    await listWorkspaces(mainWindow)
    await listPools(mainWindow)
    await missingCreds(mainWindow)
    // restore round-trips through destroyAllActive() + rebuild — the heaviest path.
    if (i % 10 === 0) await restore(mainWindow, sharedSessionFile('198.51.100.' + (i % 250), 8080))
  }
  await delay(1000)
  // Force a GC in the main process (--expose-gc, set in fixtures) so we measure
  // RETAINED memory, not the lazily-collected churn from 200× readFileSync/parse.
  await electronApp.evaluate(() => (globalThis as { gc?: () => void }).gc?.())
  await electronApp.evaluate(() => (globalThis as { gc?: () => void }).gc?.())
  await delay(500)
  const after = await sample(electronApp)
  const alive = await appResponsive(electronApp)
  const TOL = 0.15
  // This asserts the MAIN process ('Browser') doesn't leak — the store/restore
  // paths live there. `--js-flags=--expose-gc` only exposes gc in main, not the
  // renderer; total RSS would fold in the renderer's uncollected IPC-result churn
  // (200 round-trips) and read as a phantom "main-process leak". Scope to main.
  const mainRss = (s: typeof base): number => s.byType['Browser']?.rssMb ?? s.totalRssMb
  const growth = (mainRss(after) - mainRss(base)) / mainRss(base)
  const byType = (s: typeof base): string =>
    Object.entries(s.byType).map(([t, v]) => `${t}=${v.rssMb.toFixed(0)}`).join(' ')

  measure('Store-op leak', `${ITERS}× store ops → MAIN RSS ${mainRss(base).toFixed(0)}→${mainRss(after).toFixed(0)} MB (${(growth*100).toFixed(1)}%); total ${base.totalRssMb.toFixed(0)}→${after.totalRssMb.toFixed(0)}; responsive=${alive}`, Math.abs(growth) <= TOL ? 'PASS' : 'FAIL')
  if (growth > TOL) finding({
    title: 'Repeated store / restore operations leak main-process memory',
    severity: 'medium', effort: 'M', confidence: 'medium',
    detail: `After ${ITERS} store-op iterations the MAIN-process RSS grew ${(growth*100).toFixed(1)}% (>${TOL*100}% tol, post-GC). The workspace/pool stores readFileSync on every call and restore round-trips destroyAllActive(); a retained reference along that path would accumulate.`,
  })
  console.log(`[store] op-leak: MAIN ${mainRss(base).toFixed(0)}→${mainRss(after).toFixed(0)} (${(growth*100).toFixed(1)}%) total=${after.totalRssMb.toFixed(0)} responsive=${alive} | base[${byType(base)}] after[${byType(after)}]`)
  expect(alive, 'app responsive after store-op loop').toBe(true)
  expect(growth, 'no runaway main-process growth from store ops').toBeLessThanOrEqual(TOL)
})
