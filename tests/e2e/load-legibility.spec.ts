import { test, expect } from './fixtures'
import { setGrid, launchCell } from './perf-helpers'
import { startContentServer } from './servers'
import { loadCell, cellStatus, waitForStatus, delay, deadLoopbackUrl } from './resilience-helpers'

/**
 * Load-error legibility. A NET-level failure (DNS/refused/proxy/cert — no HTTP
 * status) used to get reset back to 'live' by the error document's own
 * did-finish-load, leaving the table reading "live" on a page that never loaded.
 * It must now STICK as a failure and carry the Chromium reason, the same way the
 * HTTP-status path (N2) does. Deterministic + offline (a dead loopback port).
 */
test.describe('load-error legibility', () => {
  test('a net-level failure sticks as an error and carries the reason', async ({ mainWindow }) => {
    test.setTimeout(60_000)
    const srv = await startContentServer()
    try {
      await setGrid(mainWindow, 1, 1)
      await delay(300)
      await launchCell(mainWindow, 0, '', srv.url) // loopback 200 → live first
      await waitForStatus(mainWindow, 'live', 1)

      // Navigate the live cell to a dead loopback port → ERR_CONNECTION_REFUSED.
      await loadCell(mainWindow, 0, await deadLoopbackUrl())

      // It must settle to dead/error...
      await expect.poll(() => cellStatus(mainWindow, 0), { timeout: 10_000 }).toMatch(/^(dead|error)$/)
      // ...and STAY there — the error document's did-finish-load must not flip it
      // back to 'live' (that was the bug: table said live on a failed page).
      await delay(1500)
      expect(await cellStatus(mainWindow, 0), 'net failure stays dead, not reset to live').toMatch(/^(dead|error)$/)

      const le = await mainWindow.evaluate(async () => {
        const g = await window.panoptly.getGridState()
        return g.cells.find((c) => c.slotIndex === 0)?.loadError ?? null
      })
      expect(le, 'the failed cell carries a loadError reason').toBeTruthy()
      expect(String(le?.description), 'a Chromium net-error code is surfaced').toContain('ERR_')
    } finally {
      await srv.close()
    }
  })
})
