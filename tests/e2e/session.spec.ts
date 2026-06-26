import { test, expect } from './fixtures'
import { setGridSize, launchBatch, liveCount, snapshot, restore } from './helpers'

/**
 * Track A — save → load round-trips the layout and each slot's proxy + URL.
 * Uses the in-app workspace snapshot/restore IPC (the WorkspacesMenu path),
 * which avoids the native file dialog. Cells that were live reopen LIVE
 * (closing/reopening never parks).
 */

interface SnapFile {
  layout: { columnWeights: number[]; rowWeights: number[] }
  cells: { slotIndex: number; url?: string; proxy?: { raw: string } }[]
}

function gridDims(mainWindow: import('@playwright/test').Page): Promise<{ rows: number; cols: number }> {
  return mainWindow.evaluate(async () => {
    const g = await window.panoptly.getGridState()
    return { rows: g.rows, cols: g.cols }
  })
}

test.describe('save / load round-trip', () => {
  test('restores layout and per-slot proxy + URL', async ({ mainWindow, cells, ipEcho, startProxy }) => {
    const proxy = await startProxy('ok')

    // A distinctive 1×2 layout: slot 0 proxied, slot 1 direct.
    await setGridSize(mainWindow, 1, 2)
    await launchBatch(mainWindow, [
      { slotIndex: 0, proxyLine: proxy.hostPort, url: `${ipEcho.url}?s0` },
      { slotIndex: 1, proxyLine: '', url: `${ipEcho.url}?s1` },
    ])
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    // Wait for both navigations to commit so the snapshot captures their URLs
    // (a cell is "live" the moment its view exists, before getURL() resolves).
    await cells.waitForCell('?s0')
    await cells.waitForCell('?s1')

    const file = (await snapshot(mainWindow)) as SnapFile
    // The snapshot itself captures the layout + per-slot proxy/URL.
    expect(file.layout.columnWeights).toHaveLength(2)
    expect(file.layout.rowWeights).toHaveLength(1)
    const s0 = file.cells.find((c) => c.slotIndex === 0)!
    const s1 = file.cells.find((c) => c.slotIndex === 1)!
    expect(s0.proxy?.raw).toBe(proxy.hostPort)
    expect(s0.url).toContain('?s0')
    expect(s1.proxy).toBeUndefined()
    expect(s1.url).toContain('?s1')

    // Disrupt the arrangement, then restore from the snapshot.
    await setGridSize(mainWindow, 3, 3)
    await restore(mainWindow, file)

    // Layout round-trips back to 1×2…
    await expect.poll(() => gridDims(mainWindow)).toEqual({ rows: 1, cols: 2 })
    // …the cells reopen LIVE (closing/reopening never parks)…
    await expect.poll(() => liveCount(mainWindow)).toBe(2)
    await cells.waitForCell('?s0')
    await cells.waitForCell('?s1')
    // …and the per-slot proxy + URL come back.
    const after = (await snapshot(mainWindow)) as SnapFile
    const r0 = after.cells.find((c) => c.slotIndex === 0)!
    const r1 = after.cells.find((c) => c.slotIndex === 1)!
    expect(r0.proxy?.raw).toBe(proxy.hostPort)
    expect(r0.url).toContain('?s0')
    expect(r1.proxy).toBeUndefined()
    expect(r1.url).toContain('?s1')
  })
})
