/**
 * Split view (design §6.5b): the Table pane sits over the live cell grid,
 * separated by an 8px draggable horizontal divider. Unlike Table view, the
 * native cells are NOT hidden — they're the bottom pane and auto-confine below
 * the table because the main process subtracts the same panelHeight from the
 * native cell bounds (getSlotRects). These assertions read the renderer DOM
 * (divider position, table pane, cell-tile position) so they run at any window
 * height — no screenshot, unlike visual.spec.ts.
 */
import { test, expect } from './fixtures'
import { startContentServer, type ContentServer } from './servers'
import { setGridSize, launchBatch } from './helpers'
import type { Page } from '@playwright/test'

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

const DIVIDER = '[role="separator"][aria-label="Resize the table and grid panes"]'

async function waitLive(win: Page, n: number): Promise<void> {
  await win.waitForFunction(
    async (want) => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length >= want,
    n,
    { timeout: 30000 },
  )
}

test.describe('Split view', () => {
  test('shows the table over the live grid with a draggable divider', async ({ mainWindow: win }) => {
    test.setTimeout(120_000)
    await setGridSize(win, 1, 2)
    await launchBatch(win, [
      { slotIndex: 0, proxyLine: '', url: `${content.url}a` },
      { slotIndex: 1, proxyLine: '', url: `${content.url}b` },
    ])
    await waitLive(win, 2)

    // Enter Split from the view-bar segmented control.
    await win.getByTestId('toolbar').getByTestId('split-toggle').click()
    const divider = win.locator(DIVIDER)
    await expect(divider).toBeVisible()
    await expect(win.getByTestId('table-view')).toBeVisible()

    // _electron windows report no Playwright viewport; read the real inner height.
    const h = await win.evaluate(() => window.innerHeight)

    // The table pane is PARTIAL: the divider sits in the middle band, not pinned
    // to the top (grid-only) or bottom (table-only). Default splitRatio = 0.5.
    const d0 = await divider.boundingBox()
    expect(d0).not.toBeNull()
    expect(d0!.y).toBeGreaterThan(h * 0.25)
    expect(d0!.y).toBeLessThan(h * 0.75)

    // A live cell tile confines BELOW the divider — the grid is the bottom pane,
    // not hidden (which is what distinguishes Split from Table).
    const tile = win.locator('[data-testid="cell-tile"][data-live="true"]').first()
    const t0 = await tile.boundingBox()
    expect(t0).not.toBeNull()
    expect(t0!.y).toBeGreaterThanOrEqual(d0!.y)

    // Drag the divider DOWN — the table pane grows, the grid shrinks below it.
    await divider.hover()
    await win.mouse.down()
    await win.mouse.move(d0!.x + d0!.width / 2, d0!.y + 140, { steps: 8 })
    await win.mouse.up()
    const d1 = await divider.boundingBox()
    expect(d1).not.toBeNull()
    expect(d1!.y).toBeGreaterThan(d0!.y + 40)

    // The grid tracked the divider down (its top moved with the table pane).
    const t1 = await tile.boundingBox()
    expect(t1!.y).toBeGreaterThan(t0!.y + 40)

    // Back to Grid: the divider and table pane are gone (cells fill the canvas).
    await win.getByTestId('toolbar').getByTestId('grid-toggle').click()
    await expect(win.locator(DIVIDER)).toHaveCount(0)
    await expect(win.getByTestId('table-view')).toHaveCount(0)
  })
})
