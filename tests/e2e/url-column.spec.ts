import { test, expect } from './fixtures'
import { setGridSize, launchBatch, liveCount, rowUrlInput } from './helpers'

/**
 * Targeted regression for observation A: a *programmatic* batch launch must
 * populate the advanced table's URL column for every slot. The earlier proxy
 * spec routed around this by driving setup through the table; this spec hits the
 * suspected path head-on. Main commits each navigation before we assert (we wait
 * on the CDP pages), so an empty URL input here is a renderer/IPC bug, not a race
 * — `toHaveValue` still gives the app the full expect timeout to catch up.
 */

test.describe('advanced table URL column', () => {
  test('populates for every slot after a programmatic batch launch', async ({
    mainWindow,
    cells,
    ipEcho,
  }) => {
    await setGridSize(mainWindow, 1, 3)
    const items = [0, 1, 2].map((i) => ({
      slotIndex: i,
      proxyLine: '',
      url: `${ipEcho.url}?cell=${i}`,
    }))
    await launchBatch(mainWindow, items)

    await expect.poll(() => liveCount(mainWindow)).toBe(3)
    // Every navigation has committed in main (CDP sees each page).
    for (const i of [0, 1, 2]) await cells.waitForCell(`cell=${i}`)

    // The table's URL column should reflect each live cell's URL.
    for (const i of [0, 1, 2]) {
      await expect(rowUrlInput(mainWindow, i)).toHaveValue(new RegExp(`cell=${i}`))
    }
  })

  // Reproduces the exact shape that once showed a blank slot-0 URL column
  // (default 2×3 grid, two cells at slots 0/1) to confirm whether observation A
  // is a reproducible defect or was a transient artifact.
  test('populates both slots after a 2-cell batch in the default grid', async ({
    mainWindow,
    cells,
    ipEcho,
  }) => {
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?a` },
      { slotIndex: 1, proxyLine: '', url: `${ipEcho.url}?b` },
    ])
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    await cells.waitForCell('?a')
    await cells.waitForCell('?b')

    await expect(rowUrlInput(mainWindow, 0)).toHaveValue(/\?a/)
    await expect(rowUrlInput(mainWindow, 1)).toHaveValue(/\?b/)
  })
})
