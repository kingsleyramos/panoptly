import { test, expect } from './fixtures'
import { rowProxyInput, rowUrlInput, applyAllButton, liveCount } from './helpers'

/**
 * Track A — in-table per-cell edits. Both edits commit on Enter (ProxyTable):
 *   • a proxy edit relaunches that one cell (commitProxy → cell.launch);
 *   • a URL edit navigates the live cell in place (commitUrl → cell.loadUrl).
 *
 * Driven entirely through the config table (the surface these handlers belong
 * to), so the test owns each slot's URL rather than depending on async seeding.
 * The URL input's title flips to "Press Enter to navigate" once a slot is live —
 * a reliable signal the renderer has the cell before we edit it.
 */

const LIVE_TITLE = 'Press Enter to navigate'

test.describe('edit proxy + Enter', () => {
  test('relaunches only the edited cell, leaving the other untouched', async ({
    mainWindow,
    cells,
    ipEcho,
    startProxy,
  }) => {
    const proxy = await startProxy('ok')

    // Two no-proxy cells via the table, distinct URLs so CDP can tell them apart.
    await rowUrlInput(mainWindow, 0).fill(`${ipEcho.url}?a`)
    await rowUrlInput(mainWindow, 0).press('Enter')
    await rowUrlInput(mainWindow, 1).fill(`${ipEcho.url}?b`)
    await rowUrlInput(mainWindow, 1).press('Enter')
    await applyAllButton(mainWindow).click()

    const page0 = await cells.waitForCell('?a')
    const page1 = await cells.waitForCell('?b')
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    await expect(rowUrlInput(mainWindow, 0)).toHaveAttribute('title', LIVE_TITLE)

    // Edit slot 0's proxy and commit with Enter → relaunches slot 0 only.
    await rowProxyInput(mainWindow, 0).fill(proxy.hostPort)
    await rowProxyInput(mainWindow, 0).press('Enter')

    // Slot 0's original WebContentsView is torn down (relaunch = new partition).
    await expect.poll(() => page0.isClosed(), { timeout: 15_000 }).toBe(true)
    // Slot 1 is never touched.
    expect(page1.isClosed()).toBe(false)
    expect(page1.url()).toContain('?b')
    // Slot 0 comes back at the same URL, still two live cells.
    await cells.waitForCell('?a')
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
  })
})

test.describe('edit URL + Enter', () => {
  test('navigates the live cell in place (same view, new URL)', async ({
    mainWindow,
    cells,
    ipEcho,
  }) => {
    await rowUrlInput(mainWindow, 0).fill(`${ipEcho.url}?a`)
    await rowUrlInput(mainWindow, 0).press('Enter')
    await applyAllButton(mainWindow).click()

    const page = await cells.waitForCell('?a')
    await expect.poll(() => liveCount(mainWindow)).toBe(1)
    await expect(rowUrlInput(mainWindow, 0)).toHaveAttribute('title', LIVE_TITLE)

    // Edit slot 0's URL and commit with Enter → navigates the same cell.
    await rowUrlInput(mainWindow, 0).fill(`${ipEcho.url}?c`)
    await rowUrlInput(mainWindow, 0).press('Enter')

    // Same Page object navigates to the new URL — not a relaunch.
    await expect.poll(() => page.url(), { timeout: 15_000 }).toContain('?c')
    expect(page.isClosed()).toBe(false)
    await expect.poll(() => liveCount(mainWindow)).toBe(1)
  })
})
