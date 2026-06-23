/**
 * B1 — the real-IP-leak guarantee (HARDENING, non-negotiable). A proxy tool must
 * NEVER egress on the machine's real IP when a proxy was intended. This is a
 * STANDING network-path test, not a UI check: it asserts on whether a request
 * actually reached the real IP — a flag/dot colour could read "blocked" while the
 * traffic still leaked.
 *
 * Mechanism (per CLAUDE.md): bind the IP-echo stub to a NON-loopback interface.
 * Chromium bypasses configured proxies for loopback, so a hit on the non-loopback
 * echo means the request reached the real IP — DIRECTLY (the leak we forbid) unless
 * it came through a working proxy. We assert `echo.hits` does not increase across
 * three failure modes:
 *   (1) invalid proxy  — specified but unparseable  (fail-closed at entry)
 *   (2) down proxy     — valid line, nothing listening (no implicit DIRECT fallback)
 *   (3) mid-session death — a working proxy killed under a live cell
 *
 * Skips cleanly offline (no non-loopback IPv4). Run: npx playwright test real-ip-leak
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, closeAll, delay, waitForLiveExact } from './perf-helpers'
import { nonLoopbackHost, setIpEchoUrl } from './helpers'
import { startIpEchoStub, STUB_ECHO } from './servers'
import { installVerifiedSink, waitForVerified, cellStatus } from './resilience-helpers'

test('B1: no request egresses on the real IP for an invalid / down / mid-death proxy', async ({
  mainWindow,
  startProxy,
}) => {
  const host = nonLoopbackHost()
  test.skip(host === null, 'No non-loopback IPv4 — cannot tell a real-IP egress from a loopback hit.')
  test.setTimeout(120_000)

  // Echo on the real (non-loopback) interface. Both the verify URL AND each cell's
  // page point here, so ANY non-proxied request to it bumps echo.hits — the leak.
  const echo = await startIpEchoStub(STUB_ECHO, host!)
  // The verified sink keeps the latest payload per slot, so clear slot 0 before
  // each scenario to force waitForVerified to read THIS launch's fresh result.
  const clearVerified = (slot: number): Promise<void> =>
    mainWindow.evaluate((s) => {
      const m = (window as unknown as { __resilVerified?: Record<number, unknown> }).__resilVerified
      if (m) delete m[s]
    }, slot)
  try {
    await setIpEchoUrl(mainWindow, echo.url)
    await installVerifiedSink(mainWindow)
    await setGrid(mainWindow, 1, 1)
    await delay(300)

    // ── (1) INVALID proxy — specified but unparseable: fail closed at entry ──
    const hits1 = echo.hits
    await clearVerified(0)
    await launchCell(mainWindow, 0, 'garbage-not-a-proxy', `${echo.url}?b1-invalid`)
    const vInvalid = await waitForVerified(mainWindow, 0, 20_000)
    expect(vInvalid.dead, 'invalid-proxy cell must not verify on a real IP').toBe(true)
    expect(await cellStatus(mainWindow, 0), 'invalid-proxy cell must not read live').not.toBe('live')
    expect(echo.hits - hits1, 'INVALID proxy: zero requests reached the real IP').toBe(0)
    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0)

    // ── (2) DOWN proxy — valid line, nothing listening: no DIRECT fallback ──
    const hits2 = echo.hits
    await clearVerified(0)
    await launchCell(mainWindow, 0, '127.0.0.1:1', `${echo.url}?b1-down`)
    const vDown = await waitForVerified(mainWindow, 0, 20_000)
    expect(vDown.dead, 'down-proxy cell must not verify').toBe(true)
    expect(echo.hits - hits2, 'DOWN proxy: zero requests fell back to the real IP').toBe(0)
    await closeAll(mainWindow)
    await waitForLiveExact(mainWindow, 0)

    // ── (3) MID-SESSION death — a working proxy killed under a live cell ──
    const proxy = await startProxy('ok')
    await clearVerified(0)
    await launchCell(mainWindow, 0, proxy.hostPort, `${echo.url}?b1-mid`)
    const vOk = await waitForVerified(mainWindow, 0, 20_000)
    // Sanity: a working proxy DID verify and the traffic went THROUGH the proxy.
    expect(vOk.dead, 'working proxy verifies (sanity)').toBe(false)
    expect(proxy.requests.length, 'traffic traversed the proxy (sanity)').toBeGreaterThan(0)

    await proxy.close() // kill the proxy mid-session
    const hits3 = echo.hits
    // Force fresh traffic now that the proxy is dead — it must fail, not go direct.
    await mainWindow.evaluate((u) => window.panoptly.cell.loadUrl(0, u), `${echo.url}?b1-mid-after-death`)
    await delay(2500)
    expect(echo.hits - hits3, 'MID-DEATH: zero requests fell back to the real IP').toBe(0)
  } finally {
    await echo.close()
  }
})
