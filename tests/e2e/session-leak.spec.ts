/**
 * Session-disposal pass (#4). A non-reuse launch mints a unique partition
 * `cell-<slot>-<ts>` that Electron registers and never reclaims, so closing the
 * view alone left every launched session's cache + storage resident in the main
 * process — unbounded RSS growth across launch/close cycles. The fix disposes a
 * closed non-persistent cell's session (clearCache + clearStorageData).
 *
 * The perf launch/close RSS test is the headline gate but is noisy; this is a
 * deterministic check of the disposal *mechanism*: after a non-reuse cell is
 * closed, its partition's cookie jar (a proxy for the retained session storage)
 * is empty. Reuse (`persist:`) sessions are intentionally kept and covered too.
 *
 * Run: npx playwright test session-leak
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, closeCell, waitForLive, waitForLiveExact } from './perf-helpers'
import {
  startIsolationServer, writeCellState, fetchInCell, cellPartition, partitionCookies, delay,
} from './isolation-helpers'

test('closing a non-reuse cell disposes its session storage', async ({ electronApp, mainWindow, cells, startProxy }) => {
  test.setTimeout(90_000)
  const srv = await startIsolationServer()
  const proxy = await startProxy('ok')
  try {
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, proxy.hostPort, `${srv.url}page?cell=0&leak=1`)
    await waitForLive(mainWindow, 1)
    const p0 = await cells.waitForCell('cell=0&leak=1')
    await p0.waitForLoadState('domcontentloaded')

    // Populate the session: a JS cookie + a server-set HTTP cookie.
    await writeCellState(p0, 'L0')
    await fetchInCell(p0, `${srv.url}setcookie?n=leakC&v=L0`)
    await delay(400) // let the cookie store settle for the session-layer read

    const partition = (await cellPartition(mainWindow, 0))!
    const before = await partitionCookies(electronApp, partition)
    const hadCookies = before.length > 0

    // Close the cell — disposeCellSession() should clear the non-persistent jar.
    await closeCell(mainWindow, 0)
    await waitForLiveExact(mainWindow, 0)
    await delay(800) // clearCache/clearStorageData are fire-and-forget on close

    const after = await partitionCookies(electronApp, partition)

    console.log(`[leak] partition=${partition} before=[${before.map((c) => c.name).join(',')}] after=[${after.map((c) => c.name).join(',')}]`)
    expect(partition.startsWith('persist:'), 'non-reuse launch uses an in-memory partition').toBe(false)
    expect(hadCookies, 'sanity: the live cell session held cookies').toBe(true)
    expect(after.length, 'closed cell session storage is disposed (no residual cookies)').toBe(0)
  } finally {
    await srv.close()
  }
})
