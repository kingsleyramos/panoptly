/**
 * Cancelling an in-progress batch launch. Launching many cells runs in waves of
 * `concurrency` with `delayMs` between them; while a multi-wave launch is in
 * flight the toolbar Launch button becomes a "Stop N/M" control (#9) that stops
 * the remaining waves (already-launched cells stay — cancel is non-destructive).
 *
 * Run: npx playwright test launch-cancel
 */
import { test, expect } from './fixtures'
import { liveCount, delay } from './perf-helpers'

test('the Launch button becomes Stop and cancels the remaining waves', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  // 5 cells, one per wave, 1s between waves — slow enough to cancel mid-flight.
  const items = Array.from({ length: 5 }, (_, i) => ({ slotIndex: i, proxyLine: '', url: `${ipEcho.url}?b${i}` }))
  await mainWindow.evaluate(
    (it) => { void window.panoptly.launchBatch({ items: it, concurrency: 1, delayMs: 1000 }) },
    items,
  )

  // The primary button flips to a Stop control reporting progress.
  const launchBtn = mainWindow.getByTestId('launch-button')
  await expect(launchBtn).toContainText('Stop')
  await expect(launchBtn).toContainText('/5')

  // Let a wave or two land, then click Stop.
  await delay(1200)
  await launchBtn.click()
  // It reverts to "Launch" once the batch is no longer active.
  await expect(launchBtn).toHaveText('Launch')

  // The remaining waves never ran: fewer than all 5 cells are live.
  await delay(1200)
  const live = await liveCount(mainWindow)
  expect(live, 'some cells launched before cancel').toBeGreaterThan(0)
  expect(live, 'cancel stopped the rest').toBeLessThan(5)
})
