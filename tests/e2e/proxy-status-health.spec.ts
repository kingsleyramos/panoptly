/**
 * Proxy status & health, reconciled to the redesign.
 *
 *   1. A failed proxy surfaces a CATEGORISED reason (auth vs timeout vs network),
 *      shown as the Table view's Proxy-status cell hover tooltip (the app computes
 *      it via getProxyErrorLabel; the chip itself reads "DOWN").
 *   2. Browser-load and proxy-health are INDEPENDENT signals: a page can be live
 *      through a dead proxy, and the toolbar legend counts "Proxy fail" separately
 *      so it can't read as all-clear.
 *   3. Editing a proxy in the table relaunches + re-verifies that cell (the new
 *      click-to-edit commits on Enter, so there is no stale "verified" left behind).
 *   4. A crashed renderer flips to 'crashed' status and the cell's error overlay
 *      offers a Reload that recovers it.
 *
 * Categorisation/independence need a real proxy hop, so the echo binds to a
 * non-loopback IP (Chromium bypasses the proxy for loopback) while the page stays
 * on loopback (so it loads regardless of the proxy). Skips cleanly offline.
 *
 * Run: npx playwright test proxy-status-health
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'
import { nonLoopbackHost, setIpEchoUrl, openTableView, editTableCell, widenWindow } from './helpers'
import { startIpEchoStub, STUB_ECHO, startContentServer } from './servers'
import {
  installVerifiedSink,
  waitForVerified,
  cellStatus,
  waitForStatus,
  crashCellRenderer,
} from './resilience-helpers'

/** Row i's Proxy-status cell (the one whose chip reads "DOWN"). Its `title` is the
 *  categorised failure reason. */
const downCell = (w: import('@playwright/test').Page, i: number): import('@playwright/test').Locator =>
  w.getByTestId('table-view').locator('tbody tr').nth(i).locator('td:has(span:text-is("DOWN"))')

test('a failed proxy surfaces a categorised reason — auth vs timeout vs network — distinctly', async ({
  mainWindow,
  startProxy,
}) => {
  const host = nonLoopbackHost()
  test.skip(host === null, 'No non-loopback IPv4 — a proxy hop (auth/timeout/network) cannot be exercised against loopback.')
  test.setTimeout(120_000)

  const echo = await startIpEchoStub(STUB_ECHO, host!)
  const srv = await startContentServer()
  try {
    await setIpEchoUrl(mainWindow, echo.url)
    const auth = await startProxy('auth407')
    const timeout = await startProxy('timeout')
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 3)
    await delay(300)
    await launchCell(mainWindow, 0, auth.hostPort, `${srv.url}?auth`)
    await launchCell(mainWindow, 1, timeout.hostPort, `${srv.url}?timeout`)
    await launchCell(mainWindow, 2, 'nonexistent.invalid:8080', `${srv.url}?dns`)
    await waitForLive(mainWindow, 3)

    const vAuth = await waitForVerified(mainWindow, 0)
    const vTimeout = await waitForVerified(mainWindow, 1, 20_000)
    const vNet = await waitForVerified(mainWindow, 2)

    expect(vAuth).toMatchObject({ dead: true, errorType: 'auth' })
    expect(vTimeout).toMatchObject({ dead: true, errorType: 'timeout' })
    // A non-resolving proxy host is a DNS failure; the app has no distinct 'dns'
    // category, so it falls into the generic 'network' bucket ("Unreachable").
    expect(vNet).toMatchObject({ dead: true, errorType: 'network' })

    // The three reasons read distinctly as the Proxy-status cell's hover tooltip.
    await openTableView(mainWindow)
    await expect(downCell(mainWindow, 0)).toHaveAttribute('title', 'Auth failed')
    await expect(downCell(mainWindow, 1)).toHaveAttribute('title', 'Timed out')
    await expect(downCell(mainWindow, 2)).toHaveAttribute('title', 'Unreachable')
  } finally {
    await srv.close()
    await echo.close()
  }
})

test('browser-live and proxy-verified are independent — the legend counts proxy-health separately', async ({
  mainWindow,
  startProxy,
}) => {
  const host = nonLoopbackHost()
  test.skip(host === null, 'No non-loopback IPv4 — a live-page-through-dead-proxy split needs a real proxy hop.')
  test.setTimeout(90_000)

  const echo = await startIpEchoStub(STUB_ECHO, host!)
  const srv = await startContentServer()
  try {
    await setIpEchoUrl(mainWindow, echo.url)
    const deadProxy = await startProxy('auth407')
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, deadProxy.hostPort, `${srv.url}?live-but-proxy-dead`)
    await waitForStatus(mainWindow, 'live', 1) // the loopback page finished loading → browser live

    const v = await waitForVerified(mainWindow, 0)
    expect(v.dead, 'proxy verification failed').toBe(true)
    expect(await cellStatus(mainWindow, 0), 'browser still reports live').toBe('live')

    // A working page through a dead proxy must surface BOTH "1 Live" (browser) AND
    // "1 Proxy fail" (health) in the legend, so it can't read as all-clear. The
    // legend item exposes its full "N Label" as a title.
    await expect(mainWindow.getByTitle('1 Live')).toBeVisible()
    await expect(mainWindow.getByTitle('1 Proxy fail')).toBeVisible()
  } finally {
    await srv.close()
    await echo.close()
  }
})

test('editing a proxy in the table relaunches and re-verifies the cell', async ({ ipEcho, mainWindow, electronApp }) => {
  test.setTimeout(60_000)
  // Default fixture echo is loopback → verification succeeds with the stub IP.
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await installVerifiedSink(mainWindow)
  await launchCell(mainWindow, 0, '198.51.100.5:8080', `${ipEcho.url}?edit`)
  await waitForLive(mainWindow, 1)
  const first = await waitForVerified(mainWindow, 0)
  expect(first.dead, 'first proxy verifies (loopback echo)').toBe(false)

  // Edit the proxy in the table → commit relaunches the cell and re-verifies it.
  // Re-arm the sink so we wait for the POST-edit verification, not the stale one.
  await widenWindow(electronApp)
  await openTableView(mainWindow)
  await installVerifiedSink(mainWindow)
  await editTableCell(mainWindow, 'Proxy', 0, '198.51.100.99:9090')
  await waitForLive(mainWindow, 1)
  const second = await waitForVerified(mainWindow, 0)
  // A fresh verification for the edited proxy — current, never the stale prior one.
  expect(second.dead, 'edited proxy re-verifies (loopback echo)').toBe(false)
})

test('a crashed renderer flips to crashed status and the cell error overlay recovers it', async ({
  electronApp,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  const srv = await startContentServer()
  try {
    await setGrid(mainWindow, 1, 1)
    await delay(300)
    await launchCell(mainWindow, 0, '', `${srv.url}?crashme`)
    await waitForStatus(mainWindow, 'live', 1) // page committed → crashCellRenderer can find it by URL

    const crashed = await crashCellRenderer(electronApp, 'crashme')
    expect(crashed, 'a cell renderer was found and crashed').toBe(true)
    await waitForStatus(mainWindow, 'crashed', 1)

    // A crashed renderer can't reload, so the cell's error overlay offers a Reload
    // (the chrome's own reload is disabled while crashed — pick the enabled one).
    const tile = mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]')
    const recover = tile.locator('button:enabled', { hasText: 'Reload' })
    await expect(recover).toBeVisible()
    await recover.click()

    await waitForStatus(mainWindow, 'live', 1)
  } finally {
    await srv.close()
  }
})
