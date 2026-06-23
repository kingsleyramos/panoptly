/**
 * Session-isolation security pass. Verifies Panoptly's central promise: each cell
 * has its OWN cookies / localStorage / cache, never shared with another cell.
 * Deterministic, offline, measurement only — NO app-code changes. State is set
 * and read INSIDE cells over CDP (the `cells` fixture gives a real Playwright Page
 * per WebContentsView) and cross-checked at the Electron session layer via
 * `electronApp.evaluate(session.fromPartition(p).cookies.get)`.
 *
 * Any cross-cell leak is a BLOCKER. Findings → qa/security-findings.md.
 * Run: npx playwright test session-isolation
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, closeCell, waitForLive, waitForLiveExact } from './perf-helpers'
import {
  startIsolationServer, readCellState, writeCellState, cellPartition, partitionCookies,
  fetchInCell, delay, resetAcc, pushMeasure, pushFinding, pushNote, writeSecurityFindings,
  type Finding, type MeasureRow,
} from './isolation-helpers'

const record = (r: MeasureRow): void => pushMeasure(r)
const flag = (f: Finding): void => pushFinding(f)

// ── 1) Cookie + localStorage set in cell 0 are invisible to cell 1 ───────────
test('cell 0 cookie + localStorage are not visible to cell 1', async ({ electronApp, mainWindow, cells, startProxy }) => {
  test.setTimeout(90_000)
  resetAcc() // first test — clear the accumulator once
  const srv = await startIsolationServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?cell=0&g=1`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}page?cell=1&g=1`)
    await waitForLive(mainWindow, 2)
    const p0 = await cells.waitForCell('cell=0&g=1')
    const p1 = await cells.waitForCell('cell=1&g=1')
    await p0.waitForLoadState('domcontentloaded')
    await p1.waitForLoadState('domcontentloaded')

    // Set JS state in cell 0 + a server (HTTP) cookie via /setcookie.
    await writeCellState(p0, 'C0')
    await fetchInCell(p0, `${srv.url}setcookie?n=httpC&v=H0`)
    await delay(400) // let the cookie store settle for the session-layer read

    const s0 = await readCellState(p0)
    const s1 = await readCellState(p1)
    const part0 = (await cellPartition(mainWindow, 0))!
    const part1 = (await cellPartition(mainWindow, 1))!
    const jar0 = await partitionCookies(electronApp, part0)
    const jar1 = await partitionCookies(electronApp, part1)

    const wroteOk = s0.cookie.includes('isoCookie') && s0.ls === 'ls-C0' // sanity: cell 0 really set it
    const cookieLeak = /isoCookie|httpC/.test(s1.cookie) || jar1.some((c) => c.name === 'isoCookie' || c.name === 'httpC')
    const lsLeak = s1.ls !== null
    const ssLeak = s1.ss !== null

    record({ scenario: 'Cookie/storage isolation', check: 'cell 0 set isoCookie + httpC + localStorage (sanity)', observed: `cell0 cookie='${s0.cookie}', ls='${s0.ls}'; partitions ${part0} ≠ ${part1} = ${part0 !== part1}`, verdict: wroteOk && part0 !== part1 ? 'PASS' : 'FAIL' })
    record({ scenario: 'Cookie/storage isolation', check: 'cell 1 cannot see cell 0 cookies (page + session jar)', observed: `cell1 document.cookie='${s1.cookie}'; cell1 jar=[${jar1.map((c) => c.name).join(',')}]`, verdict: cookieLeak ? 'FAIL' : 'PASS' })
    record({ scenario: 'Cookie/storage isolation', check: 'cell 1 cannot see cell 0 localStorage/sessionStorage', observed: `cell1 ls=${JSON.stringify(s1.ls)}, ss=${JSON.stringify(s1.ss)}`, verdict: lsLeak || ssLeak ? 'FAIL' : 'PASS' })

    if (cookieLeak || lsLeak || ssLeak) flag({
      title: 'Cross-cell leak: cell 1 can read cell 0 cookies/storage',
      severity: 'blocker', effort: 'L', confidence: 'high',
      detail: `Cell 1 (partition ${part1}) observed state set by cell 0 (partition ${part0}): cookieLeak=${cookieLeak}, lsLeak=${lsLeak}, ssLeak=${ssLeak}. The per-cell isolation guarantee is broken — this is the product's central promise.`,
    })

    console.log(`[iso1] wrote=${wroteOk} cookieLeak=${cookieLeak} lsLeak=${lsLeak} ssLeak=${ssLeak} parts=${part0}|${part1}`)
    expect(wroteOk, 'cell 0 actually set its own state').toBe(true)
    expect(cookieLeak, 'cookie does not leak to cell 1').toBe(false)
    expect(lsLeak || ssLeak, 'web storage does not leak to cell 1').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 2) Same proxy ⇒ still separate cookie jars (isolation not keyed on proxy) ─
test('two cells on the SAME proxy still have separate cookie jars', async ({ electronApp, mainWindow, cells, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startIsolationServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    // Both cells launched through the EXACT same proxy line.
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?cell=0&g=1`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}page?cell=1&g=1`)
    await waitForLive(mainWindow, 2)
    const p0 = await cells.waitForCell('cell=0&g=1')
    const p1 = await cells.waitForCell('cell=1&g=1')
    await p0.waitForLoadState('domcontentloaded')
    await p1.waitForLoadState('domcontentloaded')

    await writeCellState(p0, 'P0')
    await fetchInCell(p0, `${srv.url}setcookie?n=proxyJar&v=PX`)
    await delay(400)
    const s1 = await readCellState(p1)
    const part0 = (await cellPartition(mainWindow, 0))!
    const part1 = (await cellPartition(mainWindow, 1))!
    const jar1 = await partitionCookies(electronApp, part1)
    const leak = /isoCookie|proxyJar/.test(s1.cookie) || s1.ls !== null || jar1.some((c) => c.name === 'isoCookie' || c.name === 'proxyJar')

    record({ scenario: 'Same-proxy isolation', check: 'both cells use one proxy line; partitions still differ', observed: `proxy=${proxy.hostPort}; part0=${part0} part1=${part1} differ=${part0 !== part1}`, verdict: part0 !== part1 ? 'PASS' : 'FAIL' })
    record({ scenario: 'Same-proxy isolation', check: 'cell 1 cannot see cell 0 jar despite shared proxy', observed: `cell1 cookie='${s1.cookie}', jar=[${jar1.map((c) => c.name).join(',')}]`, verdict: leak ? 'FAIL' : 'PASS' })
    pushNote('Partitions are keyed by slot (`cell-<slot>`, bounded/reused per #M1), never by the proxy — so two cells sharing a proxy still get distinct partitions (`cell-0` vs `cell-1`) and independent jars.')

    if (leak || part0 === part1) flag({
      title: 'Cells sharing a proxy share a cookie jar',
      severity: 'blocker', effort: 'L', confidence: 'high',
      detail: `Two cells launched through the same proxy (${proxy.hostPort}) ${part0 === part1 ? 'were assigned the SAME partition' : 'leaked cookies/storage across partitions'} — isolation must not be keyed on (or weakened by) a shared proxy.`,
    })

    console.log(`[iso2] parts=${part0}|${part1} leak=${leak}`)
    expect(part0, 'same-proxy cells get distinct partitions').not.toBe(part1)
    expect(leak, 'no jar leak across same-proxy cells').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 3) Close + relaunch in the same slot ⇒ no session residue ────────────────
test('relaunch in a slot leaves no cookie/storage/cache residue', async ({ electronApp, mainWindow, cells, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startIsolationServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?slot0&g=1`)
    await waitForLive(mainWindow, 1)
    const pOld = await cells.waitForCell('g=1')
    await pOld.waitForLoadState('domcontentloaded')

    await writeCellState(pOld, 'OLD')
    await fetchInCell(pOld, `${srv.url}setcookie?n=residue&v=R1`)
    // Prime the HTTP cache: 1st fetch hits server, 2nd (force-cache) is a cache hit.
    await fetchInCell(pOld, `${srv.url}counter`, 'force-cache')
    const cacheBodyOld = await fetchInCell(pOld, `${srv.url}counter`, 'force-cache')
    const hitsPrimed = srv.counterHits()
    const cacheWorks = hitsPrimed === 1 && cacheBodyOld === 'hit-1'
    const partOld = (await cellPartition(mainWindow, 0))!
    const jarOld = await partitionCookies(electronApp, partOld)

    // Destroy the cell, relaunch a fresh one in the same slot (non-reuse).
    await closeCell(mainWindow, 0)
    await waitForLiveExact(mainWindow, 0)
    await delay(500)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?slot0&g=2`)
    await waitForLive(mainWindow, 1)
    const pNew = await cells.waitForCell('g=2')
    await pNew.waitForLoadState('domcontentloaded')

    const sNew = await readCellState(pNew)
    const partNew = (await cellPartition(mainWindow, 0))!
    const jarNew = await partitionCookies(electronApp, partNew)
    const cacheBodyNew = await fetchInCell(pNew, `${srv.url}counter`, 'force-cache')
    const hitsAfter = srv.counterHits()

    const stateResidue = /isoCookie|residue/.test(sNew.cookie) || sNew.ls !== null || sNew.ss !== null ||
      jarNew.some((c) => c.name === 'isoCookie' || c.name === 'residue')
    const cacheResidue = cacheWorks && hitsAfter === hitsPrimed // no new server hit ⇒ served from old cache
    // #M1: a non-reuse relaunch now REUSES the bounded `cell-<slot>` partition
    // (Electron never reclaims a Session object, so a unique name per launch leaked
    // unbounded RSS). The guarantee is therefore "the reused partition is wiped",
    // not "a new name appears" — the jar must carry none of the prior cell's cookies.
    const wipedPartition = !jarNew.some((c) => c.name === 'isoCookie' || c.name === 'residue')

    record({ scenario: 'Relaunch residue', check: 'relaunched slot reuses a bounded partition, wiped clean', observed: `old=${partOld} new=${partNew} reuse=${partNew === partOld} wiped=${wipedPartition}; oldJar=[${jarOld.map((c) => c.name).join(',')}] newJar=[${jarNew.map((c) => c.name).join(',')}]`, verdict: wipedPartition ? 'PASS' : 'FAIL' })
    record({ scenario: 'Relaunch residue', check: 'no cookie/storage residue in relaunched cell', observed: `new cookie='${sNew.cookie}', ls=${JSON.stringify(sNew.ls)}, ss=${JSON.stringify(sNew.ss)}, jar=[${jarNew.map((c) => c.name).join(',')}]`, verdict: stateResidue ? 'FAIL' : 'PASS' })
    record({ scenario: 'Relaunch residue', check: 'no HTTP cache residue (new server hit on relaunch)', observed: `cacheWorks=${cacheWorks}; hits ${hitsPrimed}→${hitsAfter}; oldBody=${cacheBodyOld} newBody=${cacheBodyNew}`, verdict: !cacheWorks ? 'INFO' : cacheResidue ? 'FAIL' : 'PASS' })

    if (stateResidue || cacheResidue || !wipedPartition) flag({
      title: 'Session residue survives close + relaunch in the same slot',
      severity: 'blocker', effort: 'M', confidence: 'high',
      detail: `A cell relaunched in slot 0 saw residue from the prior cell: stateResidue=${stateResidue}, cacheResidue=${cacheResidue}, wipedPartition=${wipedPartition} (old=${partOld}, new=${partNew}). Closing/relaunching a cell must not leave cookies/storage/cache reachable by the next occupant — the reused partition must be wiped.`,
    })

    console.log(`[iso3] reuse=${partNew === partOld} wiped=${wipedPartition} stateResidue=${stateResidue} cacheWorks=${cacheWorks} cacheResidue=${cacheResidue} hits ${hitsPrimed}->${hitsAfter}`)
    expect(wipedPartition, 'reused partition carries no prior-cell cookies').toBe(true)
    // #M1 leak guard (cheap, deterministic): the relaunched partition must be the
    // bounded per-slot name, never a unique-per-launch `cell-0-<timestamp>` (which
    // accumulated one un-reclaimable Session object per launch → unbounded RSS).
    expect(partNew, 'fresh partition is bounded per-slot, not unique-per-launch (#M1)').toMatch(/^cell-0(-r\d+)?$/)
    expect(stateResidue, 'no cookie/storage residue after relaunch').toBe(false)
    if (cacheWorks) expect(cacheResidue, 'no HTTP cache residue after relaunch').toBe(false)
  } finally {
    await srv.close()
  }
})

// ── 4) HTTP cache is not shared between two live cells ───────────────────────
test('HTTP cache is per-cell (one cell does not serve another from cache)', async ({ mainWindow, cells, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startIsolationServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?cell=0&g=1`)
    await launchCell(mainWindow, 1, proxy.hostPort, `${srv.url}page?cell=1&g=1`)
    await waitForLive(mainWindow, 2)
    const p0 = await cells.waitForCell('cell=0&g=1')
    const p1 = await cells.waitForCell('cell=1&g=1')
    await p0.waitForLoadState('domcontentloaded')
    await p1.waitForLoadState('domcontentloaded')

    // Cell 0 fetches the cacheable counter twice (2nd is a cache hit) ⇒ hits=1.
    await fetchInCell(p0, `${srv.url}counter`, 'force-cache')
    const body0 = await fetchInCell(p0, `${srv.url}counter`, 'force-cache')
    const hitsAfter0 = srv.counterHits()
    // Cell 1 fetches the SAME URL. Its cache is empty ⇒ a new server hit (hits=2),
    // and a different body. If the cache were shared, it would reuse hit-1.
    const body1 = await fetchInCell(p1, `${srv.url}counter`, 'force-cache')
    const hitsAfter1 = srv.counterHits()

    const cacheWorks = hitsAfter0 === 1 && body0 === 'hit-1' // cell 0's 2nd fetch was a cache hit
    const cacheShared = body1 === body0 || hitsAfter1 === hitsAfter0 // cell 1 reused cell 0's cache

    record({ scenario: 'Cache isolation', check: "cell 0's repeat fetch is a cache hit (mechanism sanity)", observed: `hits after cell0 ×2 = ${hitsAfter0}; body0=${body0}`, verdict: cacheWorks ? 'PASS' : 'INFO' })
    record({ scenario: 'Cache isolation', check: 'cell 1 is NOT served from cell 0 cache', observed: `cell1 body=${body1}; hits ${hitsAfter0}→${hitsAfter1}`, verdict: !cacheWorks ? 'INFO' : cacheShared ? 'FAIL' : 'PASS' })

    if (cacheWorks && cacheShared) flag({
      title: 'HTTP cache shared across cells',
      severity: 'blocker', effort: 'M', confidence: 'high',
      detail: `Cell 1 received cell 0's cached /counter response (body0=${body0}, body1=${body1}, server hits ${hitsAfter0}→${hitsAfter1}) — a shared HTTP cache leaks one cell's fetched content (and ETags/timing) to another.`,
    })

    console.log(`[iso4] cacheWorks=${cacheWorks} cacheShared=${cacheShared} hits=${hitsAfter0}->${hitsAfter1} bodies=${body0}|${body1}`)
    if (cacheWorks) expect(cacheShared, 'HTTP cache is not shared between cells').toBe(false)
  } finally {
    await srv.close()
  }
})

test.afterAll(() => {
  writeSecurityFindings()
  console.log('[isol] wrote qa/security-findings.md')
})
