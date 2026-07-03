/**
 * Cancelling an in-progress batch launch. Launching many cells runs in waves of
 * `concurrency` with `delayMs` between them; the floating "Launching N of M…"
 * banner offers a Cancel that stops the remaining waves (already-launched cells
 * stay — cancel is non-destructive).
 *
 * Run: npx playwright test launch-cancel
 */
import { test, expect } from './fixtures'
import { liveCount, delay } from './perf-helpers'

test('cancel stops the remaining waves of a multi-wave batch launch', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  // 5 cells, one per wave, 1s between waves — slow enough to cancel mid-flight.
  const items = Array.from({ length: 5 }, (_, i) => ({ slotIndex: i, proxyLine: '', url: `${ipEcho.url}?b${i}` }))
  await mainWindow.evaluate(
    (it) => { void window.panoptly.launchBatch({ items: it, concurrency: 1, delayMs: 1000 }) },
    items,
  )

  const banner = mainWindow.getByTestId('launch-progress')
  await expect(banner).toBeVisible()
  await expect(banner).toContainText('of 5')

  // Let a wave or two land, then cancel.
  await delay(1200)
  await banner.getByRole('button', { name: 'Cancel' }).click()
  await expect(banner).toBeHidden()

  // The remaining waves never ran: fewer than all 5 cells are live.
  await delay(1200)
  const live = await liveCount(mainWindow)
  expect(live, 'some cells launched before cancel').toBeGreaterThan(0)
  expect(live, 'cancel stopped the rest').toBeLessThan(5)
})
