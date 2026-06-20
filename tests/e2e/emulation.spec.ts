import { test, expect } from './fixtures'
import { startContentServer, type ContentServer } from './servers'
import {
  setGridSize,
  launchBatch,
  setViewportWidth,
  setCellOverride,
  innerWidth,
} from './helpers'

/**
 * QA-0.2 (global viewport emulation, M12) and QA-1.2 (per-cell viewport override,
 * M14). The emulated viewport width is observable inside the cell as
 * window.innerWidth, so we assert it directly rather than eyeballing the scale.
 */

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

test.describe('viewport emulation', () => {
  // QA-0.2.2 / 0.2.3 — a global viewport width renders the cell at that width;
  // Auto returns to the cell's own (smaller) width.
  test('global viewport width drives the cell, Auto returns to cell width', async ({
    mainWindow,
    cells,
  }) => {
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}vp` }])
    const page = await cells.waitForCell('vp')

    const cellWidth = await innerWidth(page)
    expect(cellWidth).toBeLessThan(1440)

    await setViewportWidth(mainWindow, 1440)
    await expect.poll(() => innerWidth(page)).toBe(1440)

    await setViewportWidth(mainWindow, 0) // Auto
    await expect.poll(() => innerWidth(page)).toBeLessThan(1440)
  })

  // QA-1.2.1 / 1.2.2 — a per-cell override re-renders just that cell; siblings
  // keep their own width (here: the global default).
  test('per-cell viewport override affects only that cell', async ({ mainWindow, cells }) => {
    await setGridSize(mainWindow, 1, 2)
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${content.url}c0` },
      { slotIndex: 1, proxyLine: '', url: `${content.url}c1` },
    ])
    const p0 = await cells.waitForCell('c0')
    const p1 = await cells.waitForCell('c1')

    await setCellOverride(mainWindow, { slotIndex: 1, viewportWidth: 1920 })
    await expect.poll(() => innerWidth(p1)).toBe(1920)
    // Slot 0 is untouched (its own cell width, well under 1920).
    expect(await innerWidth(p0)).toBeLessThan(1920)
  })
})
