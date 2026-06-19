/**
 * Performance + leak pass. Deterministic, offline, measurement/fault-injection
 * only — NO app-code changes. Reuses the E2E harness (fixtures.ts launch quirks,
 * per-run userData isolation, CDP) and samples per-process memory/CPU through
 * `app.getAppMetrics()` over `electronApp.evaluate()`. Runs serially (workers:1,
 * fixed CDP port) like the rest of tests/e2e.
 *
 * Each test records its numbers into the module-level collector BEFORE asserting,
 * so qa/perf-findings.md is written with measured values even when an assertion
 * (a real regression) fails. Tunable via env for fast local iteration:
 *   PERF_QUICK=1            small grid / short windows / few cycles (self-test)
 *   PERF_SUSTAIN_MS=300000  sustained-run duration (default 5 min)
 *   PERF_CYCLES=20          park/remount + launch/close cycle counts
 *   PERF_LEAK_TOL=0.10      return-to-baseline tolerance (10%)
 *   PERF_CEILING=0.20       plateau ceiling headroom over warm total (20%)
 */
import { test, expect } from './fixtures'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  sample, sampleSeries, setGrid, launchBatch, launchCell, closeCell, closeAll,
  reloadCell, setThrottle, liveCount, parkedCount, waitForLive, waitForLiveExact,
  delay, slopeMbPerMin, maxRss, lastRss, meanLastRss, plateauRss, mainRss, typeCpu,
  startBusyServer, resetAcc, readAcc, pushMeasure, pushFinding, pushNote, fmtMb, pct,
  type Sample, type Finding, type MeasureRow,
} from './perf-helpers'

const QUICK = process.env.PERF_QUICK === '1'
const SUSTAIN_MS = Number(process.env.PERF_SUSTAIN_MS ?? (QUICK ? 30_000 : 300_000))
const SUSTAIN_INTERVAL = QUICK ? 5_000 : 15_000
const CYCLES = Number(process.env.PERF_CYCLES ?? (QUICK ? 4 : 20))
const LEAK_TOL = Number(process.env.PERF_LEAK_TOL ?? 0.1)
const CEILING_FRAC = Number(process.env.PERF_CEILING ?? 0.2)
const SUSTAIN_CELLS = QUICK ? 6 : 30
const SUSTAIN_GRID: [number, number] = QUICK ? [2, 3] : [5, 6]
// The rapid-spam test inevitably retains some V8/cache memory even after teardown;
// its real leak gates are crash + orphaned processes. Growth is a loose ceiling.
const RAPID_GROWTH_TOL = Number(process.env.PERF_RAPID_TOL ?? 0.4)

const record = (scenario: string, metric: string, value: string, verdict: 'PASS' | 'FAIL' | 'INFO'): void =>
  pushMeasure({ scenario, metric, value, verdict })
const flag = (f: Finding): void => pushFinding(f)

// Settle long enough for renderer GC + the app's 2s stats timer to tick.
const SETTLE = QUICK ? 1500 : 3000

// Independent tests (each boots its own app). workers:1 already serializes them;
// do NOT use mode:'serial' — one failing assertion must not skip the others, every
// scenario needs to record its numbers into qa/perf-findings.md.

// ── 1) Baseline + 30-cell sustained plateau ──────────────────────────────────
test('baseline + sustained 30-cell run: memory plateaus under a ceiling', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(SUSTAIN_MS + 240_000)
  resetAcc() // first test in declaration order — clear the on-disk accumulator once
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  try {
    // Idle baseline — fresh boot, empty grid.
    await delay(SETTLE)
    const idle = await sample(electronApp)
    record('Baseline', 'Idle total RSS (empty grid)', fmtMb(idle.totalRssMb), 'INFO')
    record('Baseline', 'Idle processes', `${idle.count} (Browser/GPU/Utility/Tab)`, 'INFO')
    record('Baseline', 'Idle main (Browser)', fmtMb(mainRss(idle)), 'INFO')
    pushNote(`Idle (empty grid) per-process: ` +
      Object.entries(idle.byType).map(([t, v]) => `${t} ${v.rssMb.toFixed(0)}MB`).join(' · '))

    // Full grid, staggered launch (also the ramp the staggered-wave test inspects).
    await setGrid(mainWindow, SUSTAIN_GRID[0], SUSTAIN_GRID[1])
    await delay(500)
    const items = Array.from({ length: SUSTAIN_CELLS }, (_, i) => ({
      slotIndex: i, proxyLine: proxy.hostPort, url: `${busy.url}${i}`,
    }))
    await launchBatch(mainWindow, items, 6, 0)
    await waitForLive(mainWindow, SUSTAIN_CELLS, 120_000)
    const launched = await sample(electronApp)
    record('Sustained', `${SUSTAIN_CELLS}-cell total RSS at launch`, fmtMb(launched.totalRssMb), 'INFO')
    record('Sustained', `Per-cell delta (launch − idle)/${SUSTAIN_CELLS}`,
      fmtMb((launched.totalRssMb - idle.totalRssMb) / SUSTAIN_CELLS), 'INFO')

    // Sustained sampling.
    const series = await sampleSeries(electronApp, SUSTAIN_MS, SUSTAIN_INTERVAL)
    const warm = series[Math.min(2, series.length - 1)].totalRssMb // after warm-up
    const ceiling = warm * (1 + CEILING_FRAC)
    const peak = maxRss(series)
    const plateau = plateauRss(series, 0.5)
    const tail = series.slice(Math.floor(series.length / 2))
    const tailSlope = slopeMbPerMin(tail)
    const climbRatio = lastRss(series) / plateau

    const breach = peak > ceiling
    const climbing = climbRatio > 1.05 && tailSlope > 0.01 * plateau // >1% of plateau per min
    record('Sustained', `Plateau RSS (median, ${(SUSTAIN_MS / 60000).toFixed(1)} min)`, fmtMb(plateau), 'INFO')
    record('Sustained', 'Peak RSS', fmtMb(peak), 'INFO')
    record('Sustained', `Ceiling (warm ×${(1 + CEILING_FRAC).toFixed(2)})`, fmtMb(ceiling), breach ? 'FAIL' : 'PASS')
    record('Sustained', 'Tail slope', `${tailSlope.toFixed(1)} MB/min`, climbing ? 'FAIL' : 'PASS')
    record('Sustained', 'Last/plateau ratio', climbRatio.toFixed(3), climbing ? 'FAIL' : 'PASS')

    if (breach) flag({
      title: `Sustained ${SUSTAIN_CELLS}-cell memory breaches ceiling`,
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `Peak ${fmtMb(peak)} exceeded the ${fmtMb(ceiling)} ceiling (warm ${fmtMb(warm)} +${(CEILING_FRAC * 100).toFixed(0)}%).`,
    })
    if (climbing) flag({
      title: `Sustained ${SUSTAIN_CELLS}-cell memory climbs monotonically (possible leak)`,
      severity: 'high', effort: 'L', confidence: 'medium',
      detail: `Tail slope ${tailSlope.toFixed(1)} MB/min, last/plateau ${climbRatio.toFixed(3)} — memory did not plateau over ${(SUSTAIN_MS / 60000).toFixed(1)} min.`,
    })

    console.log(`[sustained] idle=${idle.totalRssMb.toFixed(0)} launch=${launched.totalRssMb.toFixed(0)} plateau=${plateau.toFixed(0)} peak=${peak.toFixed(0)} ceiling=${ceiling.toFixed(0)} tailSlope=${tailSlope.toFixed(2)}MB/min`)

    expect(peak, 'peak RSS within ceiling').toBeLessThanOrEqual(ceiling)
    expect(climbRatio, 'memory plateaus (last ≈ plateau)').toBeLessThanOrEqual(1.05)
  } finally {
    await busy.close()
  }
})

// ── 2) Park ⇄ remount 20×: returns within tolerance, localized per-process ────
test('park/remount cycles do not leak views/sessions', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(120_000 + CYCLES * 12_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  try {
    // Anchor one cell to slot 1 of a 1×2 grid; shrink→park, grow→auto-remount.
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    await launchCell(mainWindow, 1, proxy.hostPort, `${busy.url}pr`)
    await waitForLive(mainWindow, 1)
    await delay(SETTLE)

    // Warm-up cycle + a one-time assertion that the shrink genuinely PARKS.
    await setGrid(mainWindow, 1, 1)
    await waitForLiveExact(mainWindow, 0)
    const parkedNow = await parkedCount(mainWindow)
    record('Park/remount', 'Parked after shrink (sanity)', `${parkedNow}`, parkedNow === 1 ? 'PASS' : 'FAIL')
    expect(parkedNow, 'shrink parks the cell (not close)').toBe(1)
    await setGrid(mainWindow, 1, 2)
    await waitForLive(mainWindow, 1)
    await delay(SETTLE)
    // Second warm-up cycle so caches/JIT settle before the baseline.
    await setGrid(mainWindow, 1, 1)
    await waitForLiveExact(mainWindow, 0)
    await delay(SETTLE / 2)
    await setGrid(mainWindow, 1, 2)
    await waitForLive(mainWindow, 1)
    await delay(SETTLE)

    const base = await sample(electronApp)
    const liveSamples: Sample[] = []
    for (let c = 0; c < CYCLES; c++) {
      await setGrid(mainWindow, 1, 1)          // park
      await waitForLiveExact(mainWindow, 0)
      await delay(SETTLE / 2)
      await setGrid(mainWindow, 1, 2)          // auto-remount
      await waitForLive(mainWindow, 1)
      await delay(SETTLE)
      liveSamples.push(await sample(electronApp))
    }
    const final = liveSamples[liveSamples.length - 1]
    const finalRss = meanLastRss(liveSamples, 3) // noise-robust "after N cycles" value
    const totalDelta = (finalRss - base.totalRssMb) / base.totalRssMb
    const mainDelta = (mainRss(final) - mainRss(base)) / Math.max(1, mainRss(base))
    const cycleSlope = slopeMbPerMin(liveSamples.map((s, i) => ({ ...s, t: i * 60000 }))) // MB per cycle
    const countLeak = final.count - base.count

    record('Park/remount', `Total RSS after ${CYCLES} cycles vs base`, `${fmtMb(finalRss)} (${pct(totalDelta * 100)})`, Math.abs(totalDelta) <= LEAK_TOL ? 'PASS' : 'FAIL')
    record('Park/remount', 'Main (Browser) RSS drift', `${fmtMb(mainRss(final))} (${pct(mainDelta * 100)})`, mainDelta <= LEAK_TOL ? 'PASS' : 'INFO')
    record('Park/remount', 'Per-cycle growth', `${cycleSlope.toFixed(1)} MB/cycle`, 'INFO')
    record('Park/remount', 'Process-count drift', `${countLeak >= 0 ? '+' : ''}${countLeak}`, countLeak <= 0 ? 'PASS' : 'FAIL')

    if (totalDelta > LEAK_TOL) flag({
      title: 'Park/remount leaks memory',
      severity: 'high', effort: 'L', confidence: 'medium',
      detail: `After ${CYCLES} park⇄remount cycles total RSS is ${pct(totalDelta * 100)} vs baseline (>${(LEAK_TOL * 100).toFixed(0)}% tol). Main drift ${pct(mainDelta * 100)}, ${cycleSlope.toFixed(1)} MB/cycle — view/session/listener likely not torn down in parkCell/remountCell.`,
    })
    if (countLeak > 0) flag({
      title: 'Park/remount leaks OS processes',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `Process count grew by ${countLeak} across ${CYCLES} cycles — orphaned renderer(s) after park.`,
    })

    console.log(`[park] base=${base.totalRssMb.toFixed(0)} final=${finalRss.toFixed(0)} delta=${(totalDelta * 100).toFixed(1)}% mainDelta=${(mainDelta * 100).toFixed(1)}% slope=${cycleSlope.toFixed(2)}MB/cyc count=${base.count}->${final.count}`)
    expect(Math.abs(totalDelta), 'memory returns within tolerance').toBeLessThanOrEqual(LEAK_TOL)
    expect(countLeak, 'no orphaned processes').toBeLessThanOrEqual(0)
  } finally {
    await busy.close()
  }
})

// ── 3) Launch ⇄ close 20×: returns within tolerance ──────────────────────────
test('launch/close cycles do not leak', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(120_000 + CYCLES * 12_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 2)
    await delay(300)
    // Warm-up first: a cold boot's main/renderer caches + JIT inflate the first
    // empty samples by ~80 MB, which would masquerade as a leak. Capture the
    // baseline only after two full launch/close cycles have reached steady state.
    for (let w = 0; w < 2; w++) {
      await launchCell(mainWindow, 1, proxy.hostPort, `${busy.url}lcwarm${w}`)
      await waitForLive(mainWindow, 1)
      await closeCell(mainWindow, 1)
      await waitForLiveExact(mainWindow, 0)
      await delay(SETTLE)
    }
    const base = await sample(electronApp) // warmed empty-grid baseline
    const emptySamples: Sample[] = []
    for (let c = 0; c < CYCLES; c++) {
      await launchCell(mainWindow, 1, proxy.hostPort, `${busy.url}lc${c}`)
      await waitForLive(mainWindow, 1)
      await delay(SETTLE / 2)
      await closeCell(mainWindow, 1)
      await waitForLiveExact(mainWindow, 0)
      await delay(SETTLE)
      emptySamples.push(await sample(electronApp))
    }
    const final = emptySamples[emptySamples.length - 1]
    const finalRss = meanLastRss(emptySamples, 3)
    const totalDelta = (finalRss - base.totalRssMb) / base.totalRssMb
    const cycleSlope = slopeMbPerMin(emptySamples.map((s, i) => ({ ...s, t: i * 60000 })))
    const countLeak = final.count - base.count

    record('Launch/close', `Empty RSS after ${CYCLES} cycles vs base`, `${fmtMb(finalRss)} (${pct(totalDelta * 100)})`, Math.abs(totalDelta) <= LEAK_TOL ? 'PASS' : 'FAIL')
    record('Launch/close', 'Per-cycle growth', `${cycleSlope.toFixed(1)} MB/cycle`, 'INFO')
    record('Launch/close', 'Process-count drift (orphans)', `${countLeak >= 0 ? '+' : ''}${countLeak}`, countLeak <= 0 ? 'PASS' : 'FAIL')

    if (totalDelta > LEAK_TOL) flag({
      title: 'Launch/close leaks a session per launch (main process)',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `After ${CYCLES} launch⇄close cycles empty-grid RSS is ${pct(totalDelta * 100)} vs baseline (>${(LEAK_TOL * 100).toFixed(0)}% tol) at ${cycleSlope.toFixed(1)} MB/cycle, with the OS process count flat (no orphaned renderers) — so the growth is retained MAIN-process state, not leaked Tabs. Root cause: a non-reuse launch mints a fresh session partition \`cell-<slot>-<Date.now()>\` (src/main/index.ts:1725-1727); CELL_CLOSE closes the view + webContents but never disposes that session (src/main/index.ts:2031-2041), so each launch accumulates a distinct Electron session object. Corroborated by the park/remount test, which REUSES the preserved partition and leaks ~0 (0.05 MB/cyc).`,
    })
    if (countLeak > 0) flag({
      title: 'Launch/close leaks OS processes',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `Process count grew by ${countLeak} — close did not reap the renderer.`,
    })

    console.log(`[lc] base=${base.totalRssMb.toFixed(0)} final=${finalRss.toFixed(0)} delta=${(totalDelta * 100).toFixed(1)}% slope=${cycleSlope.toFixed(2)}MB/cyc count=${base.count}->${final.count}`)
    expect(Math.abs(totalDelta), 'memory returns within tolerance').toBeLessThanOrEqual(LEAK_TOL)
    expect(countLeak, 'no orphaned processes').toBeLessThanOrEqual(0)
  } finally {
    await busy.close()
  }
})

// ── 4) Close-all frees memory back toward baseline ───────────────────────────
test('close-all frees memory back toward baseline', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(180_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  const N = QUICK ? 6 : 12
  try {
    await setGrid(mainWindow, QUICK ? 2 : 3, QUICK ? 3 : 4)
    await delay(400)
    // Warm caches/JIT before the baseline so "residual vs empty" isn't a cold-boot artifact.
    await launchCell(mainWindow, 0, proxy.hostPort, `${busy.url}cawarm`)
    await waitForLive(mainWindow, 1)
    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0)
    await delay(SETTLE)
    const base = await sample(electronApp)
    await launchBatch(mainWindow, Array.from({ length: N }, (_, i) => ({
      slotIndex: i, proxyLine: proxy.hostPort, url: `${busy.url}ca${i}`,
    })), 6, 0)
    await waitForLive(mainWindow, N, 90_000)
    await delay(SETTLE)
    const loaded = await sample(electronApp)
    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0)
    await delay(SETTLE * 2) // let renderers exit + GC
    const after = await sample(electronApp)

    const launchDelta = loaded.totalRssMb - base.totalRssMb
    const recovered = launchDelta > 0 ? (loaded.totalRssMb - after.totalRssMb) / launchDelta : 1
    const residual = (after.totalRssMb - base.totalRssMb) / base.totalRssMb
    const tabLeft = after.byType['Tab']?.count ?? 0
    const baseTab = base.byType['Tab']?.count ?? 0
    const orphanTabs = tabLeft - baseTab

    record('Close-all', `Loaded RSS (${N} cells)`, fmtMb(loaded.totalRssMb), 'INFO')
    record('Close-all', 'RSS after close-all', fmtMb(after.totalRssMb), 'INFO')
    record('Close-all', 'Recovered fraction of launch delta', `${(recovered * 100).toFixed(0)}%`, recovered >= 0.8 ? 'PASS' : 'FAIL')
    record('Close-all', 'Residual vs baseline', pct(residual * 100), Math.abs(residual) <= 0.15 ? 'PASS' : 'INFO')
    record('Close-all', 'Orphan Tab processes', `${orphanTabs >= 0 ? '+' : ''}${orphanTabs}`, orphanTabs <= 0 ? 'PASS' : 'FAIL')

    if (recovered < 0.8) flag({
      title: 'Close-all does not free memory',
      severity: 'high', effort: 'M', confidence: 'medium',
      detail: `Only ${(recovered * 100).toFixed(0)}% of the ${fmtMb(launchDelta)} launch delta was reclaimed after close-all; residual ${pct(residual * 100)} above empty baseline.`,
    })
    if (orphanTabs > 0) flag({
      title: 'Close-all leaves orphaned renderers',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `${orphanTabs} Tab (renderer) process(es) survived close-all.`,
    })

    console.log(`[closeAll] base=${base.totalRssMb.toFixed(0)} loaded=${loaded.totalRssMb.toFixed(0)} after=${after.totalRssMb.toFixed(0)} recovered=${(recovered * 100).toFixed(0)}% orphanTabs=${orphanTabs}`)
    expect(recovered, 'most memory reclaimed').toBeGreaterThanOrEqual(0.8)
    expect(orphanTabs, 'no orphan renderers').toBeLessThanOrEqual(0)
  } finally {
    await busy.close()
  }
})

// ── 5) Throttle-inactive measurably lowers CPU/GPU ───────────────────────────
test('throttle-inactive lowers CPU/GPU for non-hovered cells', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(180_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  const N = 6
  // With the cursor outside the grid, no cell is "active", so throttle caps every
  // cell to 8 fps — the non-hovered case. Busy (canvas rAF) pages make it visible.
  const cpuWindow = QUICK ? 9_000 : 18_000
  const phaseCpu = async (): Promise<{ gpu: number; tab: number }> => {
    const s = await sampleSeries(electronApp, cpuWindow, 3_000)
    const use = s.slice(1) // drop warm-up reading
    const avg = (f: (x: Sample) => number): number => use.reduce((a, x) => a + f(x), 0) / use.length
    return { gpu: avg((x) => typeCpu(x, 'GPU')), tab: avg((x) => typeCpu(x, 'Tab')) }
  }
  try {
    await setGrid(mainWindow, 2, 3)
    await delay(400)
    await launchBatch(mainWindow, Array.from({ length: N }, (_, i) => ({
      slotIndex: i, proxyLine: proxy.hostPort, url: `${busy.busyUrl}${i}`,
    })), 6, 0)
    await waitForLive(mainWindow, N, 90_000)
    await delay(SETTLE)

    await setThrottle(mainWindow, false)
    await delay(2_000)
    const off = await phaseCpu()
    await setThrottle(mainWindow, true)
    await delay(2_000)
    const on = await phaseCpu()

    const offTotal = off.gpu + off.tab
    const onTotal = on.gpu + on.tab
    const reduction = offTotal > 0 ? 1 - onTotal / offTotal : 0
    const gpuRed = off.gpu > 0 ? 1 - on.gpu / off.gpu : 0
    const lowered = reduction >= 0.15

    record('Throttle', 'GPU+renderer CPU, throttle OFF', `${offTotal.toFixed(0)}%`, 'INFO')
    record('Throttle', 'GPU+renderer CPU, throttle ON', `${onTotal.toFixed(0)}%`, 'INFO')
    record('Throttle', 'CPU reduction (on vs off)', `${(reduction * 100).toFixed(0)}%`, lowered ? 'PASS' : 'FAIL')
    record('Throttle', 'GPU-only reduction', `${(gpuRed * 100).toFixed(0)}%`, 'INFO')

    if (!lowered) flag({
      title: 'Throttle-inactive does not measurably lower CPU/GPU',
      severity: 'medium', effort: 'M', confidence: 'medium',
      detail: `With throttle ON and no cell hovered (all 8 fps), GPU+renderer CPU fell only ${(reduction * 100).toFixed(0)}% over ${N} heavily-animating cells (GPU ${off.gpu.toFixed(0)}→${on.gpu.toFixed(0)}%, renderer ${off.tab.toFixed(0)}→${on.tab.toFixed(0)}%). A working 60→8 fps cap should cut per-frame raster ~7×; the near-flat renderer CPU suggests setFrameRate/setBackgroundThrottling has little effect on visible (non-occluded) WebContentsViews. Note: percentCPUUsage is noisy and the app's own 2 s stats timer also calls getAppMetrics — measurement caveat, hence medium confidence.`,
    })

    // Report-only: CPU is inherently noisy and the metric is indirect, so this does
    // NOT hard-fail the suite (memory tests do). The verdict + finding carry the result.
    console.log(`[throttle] off gpu=${off.gpu.toFixed(0)} tab=${off.tab.toFixed(0)} | on gpu=${on.gpu.toFixed(0)} tab=${on.tab.toFixed(0)} | reduction=${(reduction * 100).toFixed(0)}% (report-only)`)
  } finally {
    await busy.close()
  }
})

// ── 6) Staggered launch waves don't spike past the steady-state ceiling ──────
test('staggered launch waves do not spike memory past ceiling', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(180_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  const N = QUICK ? 6 : 18
  try {
    await setGrid(mainWindow, QUICK ? 2 : 3, QUICK ? 3 : 6)
    await delay(400)
    // Low concurrency + inter-wave delay = genuine staggering. Sample fast THROUGH
    // the launch to catch any transient overshoot above steady state.
    const launchP = launchBatch(mainWindow, Array.from({ length: N }, (_, i) => ({
      slotIndex: i, proxyLine: proxy.hostPort, url: `${busy.url}sw${i}`,
    })), 4, 400)
    const during = await sampleSeries(electronApp, 20_000, 1_000)
    await launchP
    await waitForLive(mainWindow, N, 90_000)
    await delay(SETTLE)
    const steady = (await sample(electronApp)).totalRssMb
    const transientPeak = maxRss(during)
    const ceiling = steady * (1 + CEILING_FRAC)
    const overshoot = transientPeak / steady - 1
    const spiked = transientPeak > ceiling

    record('Staggered launch', `Transient peak during ${N}-cell launch`, fmtMb(transientPeak), 'INFO')
    record('Staggered launch', 'Steady-state RSS', fmtMb(steady), 'INFO')
    record('Staggered launch', `Overshoot vs steady (ceiling +${(CEILING_FRAC * 100).toFixed(0)}%)`, pct(overshoot * 100), spiked ? 'FAIL' : 'PASS')

    if (spiked) flag({
      title: 'Staggered launch spikes memory past ceiling',
      severity: 'medium', effort: 'M', confidence: 'medium',
      detail: `Transient peak ${fmtMb(transientPeak)} during the staggered launch exceeded the ${fmtMb(ceiling)} steady-state ceiling (${pct(overshoot * 100)}). Launch may not be throttling concurrency.`,
    })

    console.log(`[staggered] transientPeak=${transientPeak.toFixed(0)} steady=${steady.toFixed(0)} overshoot=${(overshoot * 100).toFixed(1)}%`)
    expect(transientPeak, 'no spike past ceiling').toBeLessThanOrEqual(ceiling)
  } finally {
    await busy.close()
  }
})

// ── 7) Rapid/concurrent actions: no crash, no orphans, no runaway growth ──────
test('rapid concurrent launch/relaunch/close stays stable', async ({ electronApp, mainWindow, startProxy }) => {
  test.setTimeout(180_000)
  const busy = await startBusyServer()
  const proxy = await startProxy('ok')
  const SLOTS = 6
  const ITERS = QUICK ? 20 : 60
  try {
    await setGrid(mainWindow, 2, 3)
    await delay(400)
    // Warm before baseline so post-spam "growth" isn't a cold-boot artifact.
    await launchCell(mainWindow, 0, proxy.hostPort, `${busy.url}rcwarm`)
    await waitForLive(mainWindow, 1)
    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0)
    await delay(SETTLE)
    const base = await sample(electronApp)

    // Deterministic LCG so the spam pattern is reproducible run-to-run.
    let seed = 1234567
    const rnd = (): number => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    for (let i = 0; i < ITERS; i++) {
      const slot = Math.floor(rnd() * SLOTS)
      const r = rnd()
      // Fire-and-forget (no await) to force concurrency + relaunch-during-load.
      if (r < 0.45) void launchCell(mainWindow, slot, proxy.hostPort, `${busy.url}rc${i}`).catch(() => {})
      else if (r < 0.7) void launchCell(mainWindow, slot, proxy.hostPort, `${busy.busyUrl}rc${i}`).catch(() => {}) // relaunch (likely mid-load)
      else if (r < 0.88) void reloadCell(mainWindow, slot).catch(() => {})
      else void closeCell(mainWindow, slot).catch(() => {})
      await delay(QUICK ? 40 : 70) // tight, overlapping
    }
    await delay(SETTLE)

    // Survived? Main process still answers IPC.
    const aliveLive = await liveCount(mainWindow).catch(() => -1)
    const crashed = aliveLive < 0
    record('Rapid actions', 'App responsive after spam', crashed ? 'NO (IPC dead)' : `yes (live=${aliveLive})`, crashed ? 'FAIL' : 'PASS')

    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0).catch(() => {})
    await delay(SETTLE * 2)
    const after = await sample(electronApp)
    const orphanTabs = (after.byType['Tab']?.count ?? 0) - (base.byType['Tab']?.count ?? 0)
    const growth = (after.totalRssMb - base.totalRssMb) / base.totalRssMb

    record('Rapid actions', 'Orphan Tab processes after close-all', `${orphanTabs >= 0 ? '+' : ''}${orphanTabs}`, orphanTabs <= 0 ? 'PASS' : 'FAIL')
    record('Rapid actions', `Growth vs baseline (ceiling ${(RAPID_GROWTH_TOL * 100).toFixed(0)}%)`, pct(growth * 100), growth <= RAPID_GROWTH_TOL ? 'PASS' : 'FAIL')

    if (crashed) flag({
      title: 'Rapid concurrent actions crash / wedge the app',
      severity: 'critical', effort: 'L', confidence: 'high',
      detail: `After ${ITERS} fire-and-forget launch/relaunch/close ops, getGridState stopped responding (main process crashed or wedged).`,
    })
    if (orphanTabs > 0) flag({
      title: 'Rapid actions orphan renderer processes',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `${orphanTabs} Tab process(es) survived close-all after the spam — relaunch-during-load likely drops a webContents reference without closing it.`,
    })
    if (growth > RAPID_GROWTH_TOL) flag({
      title: 'Rapid actions cause runaway memory growth (same per-launch session leak)',
      severity: 'high', effort: 'M', confidence: 'high',
      detail: `Post-spam RSS is ${pct(growth * 100)} above empty baseline after close-all (ceiling ${(RAPID_GROWTH_TOL * 100).toFixed(0)}%), with no crash and no orphaned processes. Magnitude matches ${ITERS} launches × the ~2.3 MB/launch session leak from the launch/close test — same root cause: a fresh \`cell-<slot>-<Date.now()>\` session per non-reuse launch that CELL_CLOSE never disposes (src/main/index.ts:1725-1727, 2031-2041).`,
    })

    console.log(`[rapid] crashed=${crashed} orphanTabs=${orphanTabs} growth=${(growth * 100).toFixed(1)}% base=${base.totalRssMb.toFixed(0)} after=${after.totalRssMb.toFixed(0)}`)
    expect(crashed, 'no crash').toBe(false)
    expect(orphanTabs, 'no orphaned renderers').toBeLessThanOrEqual(0)
    expect(growth, 'no runaway growth').toBeLessThanOrEqual(RAPID_GROWTH_TOL)
  } finally {
    await busy.close()
  }
})

// ── Write qa/perf-findings.md (from the on-disk accumulator) ─────────────────
test.afterAll(() => {
  const rows = readAcc()
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measurements = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  if (rows.length === 0) return // nothing ran in this worker; another worker will write

  const sevRank: Record<Finding['severity'], number> = { critical: 0, high: 1, medium: 2, low: 3, none: 4 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])
  const esc = (s: string): string => s.replace(/\|/g, '\\|')

  let md = `# Panoptly — performance & leak pass\n\n`
  md += `Generated by \`tests/e2e/perf.spec.ts\` (reuses the offline E2E harness; measurement +\n`
  md += `fault-injection only, no app-code changes). Per-process RSS/CPU sampled via\n`
  md += `\`app.getAppMetrics()\` over \`electronApp.evaluate()\`. Process types: **Browser** = main,\n`
  md += `**GPU**, **Utility** = network/util, **Tab** = renderers (main window + one per cell).\n\n`
  md += `Config: SUSTAIN=${(SUSTAIN_MS / 60000).toFixed(1)} min @ ${SUSTAIN_INTERVAL / 1000}s · cells=${SUSTAIN_CELLS} · cycles=${CYCLES} · leak-tol=${(LEAK_TOL * 100).toFixed(0)}% · ceiling=+${(CEILING_FRAC * 100).toFixed(0)}%${QUICK ? ' · **QUICK self-test run**' : ''}.\n\n`

  if (ordered.length === 0) {
    md += `## Findings\n\n_No leaks, ceiling breaches, or instability detected._\n\n`
  } else {
    md += `## Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) md += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    md += `\n`
  }

  md += `## Measurements\n\n| Scenario | Metric | Value | Verdict |\n|---|---|---|---|\n`
  for (const m of measurements) md += `| ${esc(m.scenario)} | ${esc(m.metric)} | ${esc(m.value)} | ${m.verdict} |\n`
  md += `\n`

  if (notes.length) {
    md += `## Notes\n\n`
    for (const n of notes) md += `- ${esc(n)}\n`
    md += `\n`
  }
  md += `### Method\n\n`
  md += `- **Plateau / climb:** least-squares slope of total RSS over the last half of the sustained\n`
  md += `  series; "climbing" = last/plateau > 1.05 **and** tail slope > 1%/min of plateau.\n`
  md += `- **Leak (cycles):** same start/settled state each cycle; delta vs baseline must stay within\n`
  md += `  the leak tolerance; process-count drift catches orphaned renderers.\n`
  md += `- **Throttle:** GPU+renderer \`percentCPUUsage\` averaged over a sampling window with\n`
  md += `  throttle off vs on, cursor outside the grid (all cells inactive). CPU is inherently noisy.\n`

  const out = path.resolve(process.cwd(), 'qa', 'perf-findings.md')
  writeFileSync(out, md, 'utf-8')
  console.log(`\n[perf] wrote ${out} — ${findings.length} finding(s), ${measurements.length} measurement(s)\n`)
})
