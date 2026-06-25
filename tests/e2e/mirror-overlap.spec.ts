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
    // The mirror role badge: "LEADER" (leader) or "SYNC" (follower). Both live in
    // the chrome strip flow, beside the action icons — never on top of them.
    const indicator: Locator = tile.getByText(slot === 0 ? 'LEADER' : 'SYNC', { exact: true })
    // Nav moved to the inspector; the chrome's own controls are the action icons.
    // The Reload icon is the one nearest the badge, so it's the overlap canary.
    const control = tile.getByRole('button', { name: 'Reload' })

    await expect(indicator).toBeVisible()
    await expect(control).toBeVisible()

    const ib = await indicator.boundingBox()
    const cb = await control.boundingBox()
    expect(ib, `slot ${slot} indicator has a box`).not.toBeNull()
    expect(cb, `slot ${slot} control has a box`).not.toBeNull()
    expect(overlaps(ib!, cb!), `slot ${slot}: mirror badge overlaps the chrome controls`).toBe(false)
  }
})
