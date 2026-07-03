/**
 * #12 — reloading all/many cells staggers in waves of `reloadConcurrency`, pausing
 * `reloadDelayMs` between waves (mirrors the staggered launch). The reload-all IPC
 * only resolves once every wave (and its inter-wave delay) has run, so we can
 * prove the stagger deterministically by timing the awaited call rather than
 * racing individual reloads.
 *
 * Run: npx playwright test reload-stagger
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'

test('reload-all is staggered by the reload concurrency + delay settings', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 2, 2)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?r0`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?r1`)
  await launchCell(mainWindow, 2, '', `${ipEcho.url}?r2`)
  await waitForLive(mainWindow, 3)
  await delay(300)

  // One cell per wave, 1s between waves → 3 waves, 2 inter-wave gaps ≈ 2s.
  await mainWindow.evaluate(() => window.panoptly.settings.set({ reloadConcurrency: 1, reloadDelayMs: 1000 }))
  const staggeredMs = await mainWindow.evaluate(async () => {
    const t0 = performance.now()
    await window.panoptly.reloadAll('normal')
    return performance.now() - t0
  })
  // Two 1s inter-wave delays must have elapsed (generous slack for reload work).
  expect(staggeredMs, 'staggered reload waited between waves').toBeGreaterThan(1800)

  // With no delay, the same reload-all returns promptly (all cells at once).
  await mainWindow.evaluate(() => window.panoptly.settings.set({ reloadConcurrency: 6, reloadDelayMs: 0 }))
  const fastMs = await mainWindow.evaluate(async () => {
    const t0 = performance.now()
    await window.panoptly.reloadAll('normal')
    return performance.now() - t0
  })
  expect(fastMs, 'un-staggered reload does not wait').toBeLessThan(1000)
})
