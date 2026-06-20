/**
 * #16 — the mirror LEADER/Lead indicator must NOT overlap the per-cell nav
 * buttons. This is a real LAYOUT assertion (bounding-box intersection) in the
 * rendered app — the thing jsdom unit tests can't verify and that let the
 * earlier "pointer-events" half-fix slip through. The indicator now lives inside
 * the chrome strip flow, so it sits beside Back/Forward/Reload, never on top.
 *
 * Run: npx playwright test mirror-overlap
 */
import { test, expect } from './fixtures'
import type { Locator, Page } from '@playwright/test'
import { setGridSize, launchBatch, setMirrorMode, setMirrorLeader } from './helpers'

interface Rect { x: number; y: number; width: number; height: number }
function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

const liveCount = (w: Page): Promise<number> =>
  w.evaluate(async () => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length)

test('mirror leader/lead indicator does not overlap the cell nav buttons (#16)', async ({ mainWindow }) => {
  test.setTimeout(60_000)
  await setGridSize(mainWindow, 1, 2)
  await mainWindow.waitForTimeout(300)
  await launchBatch(mainWindow, [
    { slotIndex: 0, proxyLine: '', url: 'about:blank' },
    { slotIndex: 1, proxyLine: '', url: 'about:blank' },
  ])
  await expect.poll(() => liveCount(mainWindow), { timeout: 20_000 }).toBe(2)

  await setMirrorMode(mainWindow, true)
  await setMirrorLeader(mainWindow, 0) // slot 0 = LEADER, slot 1 = follower (Lead)
  await mainWindow.waitForTimeout(500)

  for (const slot of [0, 1]) {
    const tile = mainWindow.locator(`[data-testid="cell-tile"][data-slot="${slot}"]`)
    // The mirror indicator: a "LEADER" label (leader) or a "Lead" button (follower).
    const indicator: Locator =
      slot === 0 ? tile.getByText('LEADER', { exact: true }) : tile.getByRole('button', { name: /mirror leader/i })
    const back = tile.getByRole('button', { name: 'Back' })

    await expect(indicator).toBeVisible()
    await expect(back).toBeVisible()

    const ib = await indicator.boundingBox()
    const bb = await back.boundingBox()
    expect(ib, `slot ${slot} indicator has a box`).not.toBeNull()
    expect(bb, `slot ${slot} back button has a box`).not.toBeNull()
    expect(overlaps(ib!, bb!), `slot ${slot}: mirror indicator overlaps the Back button`).toBe(false)
  }
})
