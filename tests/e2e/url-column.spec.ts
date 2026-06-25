import { test, expect } from './fixtures'
import {
  setGridSize,
  launchBatch,
  liveCount,
  openTableView,
  widenWindow,
  expectTableCellValue,
} from './helpers'

/**
 * Targeted regression for observation A: a *programmatic* batch launch must
 * populate the Table view's URL column for every slot. Main commits each
 * navigation before we assert (we wait on the CDP pages), so an empty URL cell
 * here is a renderer/IPC bug, not a race. The URL cell shows only the host as
 * text, so we read its full value via the click-to-edit input.
 */

test.describe('Table view URL column', () => {
  test('populates for every slot after a programmatic batch launch', async ({
    mainWindow,
    electronApp,
    cells,
    ipEcho,
  }) => {
    await widenWindow(electronApp)
    await setGridSize(mainWindow, 1, 3)
    await launchBatch(
      mainWindow,
      [0, 1, 2].map((i) => ({ slotIndex: i, proxyLine: '', url: `${ipEcho.url}?cell=${i}` })),
    )

    await expect.poll(() => liveCount(mainWindow)).toBe(3)
    // Every navigation has committed in main (CDP sees each page).
    for (const i of [0, 1, 2]) await cells.waitForCell(`cell=${i}`)

    // The table's URL column should reflect each live cell's URL.
    await openTableView(mainWindow)
    for (const i of [0, 1, 2]) {
      await expectTableCellValue(mainWindow, 'URL', i, new RegExp(`cell=${i}`))
    }
  })

  // Reproduces the exact shape that once showed a blank slot-0 URL column
  // (default 2×3 grid, two cells at slots 0/1).
  test('populates both slots after a 2-cell batch in the default grid', async ({
    mainWindow,
    electronApp,
    cells,
    ipEcho,
  }) => {
    await widenWindow(electronApp)
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?a` },
      { slotIndex: 1, proxyLine: '', url: `${ipEcho.url}?b` },
    ])
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    await cells.waitForCell('?a')
    await cells.waitForCell('?b')

    await openTableView(mainWindow)
    await expectTableCellValue(mainWindow, 'URL', 0, /\?a/)
    await expectTableCellValue(mainWindow, 'URL', 1, /\?b/)
  })
})
