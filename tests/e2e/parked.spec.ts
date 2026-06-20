import { test, expect } from './fixtures'
import { setGridSize, launchBatch, liveCount, parkedCells, remount } from './helpers'

/**
 * Track A — shrinking the grid parks an out-of-range cell; an explicit remount
 * (the parked-tray "Remount" button → parked.remount IPC) restores it live,
 * with its preserved session/URL, into an empty slot.
 */

function slotState(
  mainWindow: import('@playwright/test').Page,
  slot: number,
): Promise<string | undefined> {
  return mainWindow.evaluate(async (s) => {
    const g = await window.panoptly.getGridState()
    return g.cells.find((c) => c.slotIndex === s)?.state
  }, slot)
}

test.describe('parked tray', () => {
  test('remount restores a parked cell into an empty slot', async ({
    mainWindow,
    cells,
    ipEcho,
  }) => {
    // 1×3 grid, cells at slots 0 and 2 (slot 1 left empty as a future target).
    await setGridSize(mainWindow, 1, 3)
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?p0` },
      { slotIndex: 2, proxyLine: '', url: `${ipEcho.url}?p2` },
    ])
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    const page2 = await cells.waitForCell('?p2')

    // Shrink to 1×2 → slot 2 (out of range) parks; slot 0 stays, slot 1 empty.
    await setGridSize(mainWindow, 1, 2)
    await expect.poll(() => liveCount(mainWindow)).toBe(1)
    await expect.poll(() => page2.isClosed(), { timeout: 15_000 }).toBe(true)
    const parked = await parkedCells(mainWindow)
    expect(parked).toHaveLength(1)
    expect(parked[0].originalSlotIndex).toBe(2)
    expect(parked[0].lastUrl).toContain('?p2')

    // Explicit remount into the empty slot 1 → the cell returns live with its URL.
    await remount(mainWindow, parked[0].partition, 1)
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    await expect.poll(() => slotState(mainWindow, 1)).toBe('live')
    const restored = await cells.waitForCell('?p2')
    expect(restored.url()).toContain('?p2')
    await expect.poll(() => parkedCells(mainWindow).then((p) => p.length)).toBe(0)
  })
})
