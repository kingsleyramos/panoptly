import { test, expect } from './fixtures'
import { launchBatch, liveCount, openTableView, editTableCell, widenWindow } from './helpers'

/**
 * Track A — per-cell edits in the Table view (the redesign's replacement for the
 * old config table). Both edits commit on Enter:
 *   • a proxy edit relaunches that one cell (onCommit → cell.launch);
 *   • a URL edit navigates the live cell in place (onCommit → cell.loadUrl).
 *
 * Cells are launched via launchBatch (IPC) so the test owns each slot's URL, then
 * edited in the Table view. Switching to the table only *hides* the native views
 * (CELLS_HIDE = removeChildView, no webContents.close), so the per-cell CDP Pages
 * stay valid across the switch.
 */

test.describe('edit proxy + Enter', () => {
  test('relaunches only the edited cell, leaving the other untouched', async ({
    mainWindow,
    electronApp,
    cells,
    ipEcho,
    startProxy,
  }) => {
    await widenWindow(electronApp)
    const proxy = await startProxy('ok')

    // Two no-proxy cells, distinct URLs so CDP can tell them apart.
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?a` },
      { slotIndex: 1, proxyLine: '', url: `${ipEcho.url}?b` },
    ])

    const page0 = await cells.waitForCell('?a')
    const page1 = await cells.waitForCell('?b')
    await expect.poll(() => liveCount(mainWindow)).toBe(2)

    // Edit slot 0's proxy in the table and commit → relaunches slot 0 only.
    await openTableView(mainWindow)
    await editTableCell(mainWindow, 'Proxy', 0, proxy.hostPort)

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
    electronApp,
    cells,
    ipEcho,
  }) => {
    await widenWindow(electronApp)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?a` }])

    const page = await cells.waitForCell('?a')
    await expect.poll(() => liveCount(mainWindow)).toBe(1)

    // Edit slot 0's URL in the table and commit → navigates the same cell.
    await openTableView(mainWindow)
    await editTableCell(mainWindow, 'URL', 0, `${ipEcho.url}?c`)

    // Same Page object navigates to the new URL — not a relaunch.
    await expect.poll(() => page.url(), { timeout: 15_000 }).toContain('?c')
    expect(page.isClosed()).toBe(false)
    await expect.poll(() => liveCount(mainWindow)).toBe(1)
  })
})
