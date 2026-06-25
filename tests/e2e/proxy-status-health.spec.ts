/**
 * Proxy status & health (Round-1 #5 / #14 / #15 + categorised verification).
 *
 *   1. A failed proxy surfaces a CATEGORISED reason (auth vs timeout vs network),
 *      shown distinctly in the table's Proxy Status column.
 *   2. Browser-load and proxy-health are INDEPENDENT signals: a page can be live
 *      through a dead proxy, and the toolbar counts "proxy-dead" separately so it
 *      can't read as all-clear.
 *   3. Editing a proxy clears its now-stale verification (no "Verified · IP" for a
 *      value that was never launched).
 *   4. A crashed renderer flips to a 'crashed' status and offers an in-chrome
 *      Relaunch that recovers the cell.
 *
 * Categorisation/independence need a real proxy hop, so the echo binds to a
 * non-loopback IP (Chromium bypasses the proxy for loopback) while the page stays
 * on loopback (so it loads regardless of the proxy). Skips cleanly offline.
 *
 * Run: npx playwright test proxy-status-health
 */
import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'
import { nonLoopbackHost, setIpEchoUrl, rowProxyInput } from './helpers'
import { startIpEchoStub, STUB_ECHO, startContentServer } from './servers'
import {
  installVerifiedSink,
  waitForVerified,
  cellStatus,
  waitForStatus,
  crashCellRenderer,
} from './resilience-helpers'

const TABLE = '[aria-label="Proxy slots"]'
const row = (w: Page, i: number): ReturnType<Page['locator']> =>
  w.locator(`${TABLE} tbody tr`).nth(i)

test('a failed proxy surfaces a categorised reason — auth vs timeout vs network — distinctly', async ({
  mainWindow,
  startProxy,
}) => {
  const host = nonLoopbackHost()
  test.skip(host === null, 'No non-loopback IPv4 — a proxy hop (auth/timeout/network) cannot be exercised against loopback.')
  test.setTimeout(120_000) // the timeout proxy needs the full 12s verification window

  const echo = await startIpEchoStub(STUB_ECHO, host!)
  const srv = await startContentServer()
  try {
    await setIpEchoUrl(mainWindow, echo.url)
    const auth = await startProxy('auth407')
    const timeout = await startProxy('timeout')
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 3)
    await delay(300)
    // Pages are loopback → they load regardless of the (failing) proxy, so the
    // cells go live and the table shows each one's proxy verdict.
    await launchCell(mainWindow, 0, auth.hostPort, `${srv.url}?auth`)
    await launchCell(mainWindow, 1, timeout.hostPort, `${srv.url}?timeout`)
    await launchCell(mainWindow, 2, 'nonexistent.invalid:8080', `${srv.url}?dns`)
    await waitForLive(mainWindow, 3)

    const vAuth = await waitForVerified(mainWindow, 0)
    const vTimeout = await waitForVerified(mainWindow, 1, 20_000)
    const vNet = await waitForVerified(mainWindow, 2)

    expect(vAuth).toMatchObject({ dead: true, errorType: 'auth' })
    expect(vTimeout).toMatchObject({ dead: true, errorType: 'timeout' })
    // A non-resolving proxy host is a DNS failure, but the app has no distinct
    // 'dns' category — it falls into the generic 'network' bucket ("Unreachable").
    // See qa/round2/new-feature-findings.md.
    expect(vNet).toMatchObject({ dead: true, errorType: 'network' })

    // The three reasons read distinctly in the Proxy Status column.
    await expect(row(mainWindow, 0).getByText('Auth failed')).toBeVisible()
    await expect(row(mainWindow, 1).getByText('Timed out')).toBeVisible()
    await expect(row(mainWindow, 2).getByText('Unreachable')).toBeVisible()
  } finally {
    await srv.close()
    await echo.close()
  }
})

test('browser-live and proxy-verified are independent — the toolbar counts proxy-health separately', async ({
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

    // A working page through a dead proxy must surface BOTH: "1 live" (browser)
    // AND "1 proxy failures" (health), so it can't read as all-clear.
    await expect(mainWindow.getByText('1 live')).toBeVisible()
    await expect(mainWindow.getByText('1 proxy failures')).toBeVisible()
  } finally {
    await srv.close()
    await echo.close()
  }
})

test('editing a proxy clears its now-stale verification in the table', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(60_000)
  // Default fixture echo is loopback → verification succeeds with the stub IP.
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, '198.51.100.5:8080', `${ipEcho.url}?edit`)
  await waitForLive(mainWindow, 1)

  const r = row(mainWindow, 0)
  await expect(r.getByText('Verified')).toBeVisible()
  await expect(r.getByText('203.0.113.7')).toBeVisible() // the verified exit IP

  // Edit the proxy field away from what's actually launched (no Enter / no commit).
  await rowProxyInput(mainWindow, 0).fill('198.51.100.99:9090')

  // The stale "Verified · IP" must give way to "Edited — relaunch to apply"; the
  // old exit IP must no longer read as this cell's verified IP.
  await expect(r.getByText(/Edited.*relaunch to apply/)).toBeVisible()
  await expect(r.getByText('Verified')).toHaveCount(0)
  await expect(r.getByText('203.0.113.7')).toHaveCount(0)
})

test('a crashed renderer flips to crashed status and the in-chrome Relaunch recovers it', async ({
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

    // Not a stale 'live' — the cell reports 'crashed'.
    await waitForStatus(mainWindow, 'crashed', 1)

    // A crashed renderer can't reload, so the chrome offers an inline Relaunch.
    const relaunch = mainWindow.getByRole('button', { name: 'Relaunch crashed cell' })
    await expect(relaunch).toBeVisible()
    await relaunch.click()

    // …and it brings the cell back live.
    await waitForStatus(mainWindow, 'live', 1)
  } finally {
    await srv.close()
  }
})
