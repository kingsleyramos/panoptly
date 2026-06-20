import { test, expect } from './fixtures'
import { startIpEchoStub, STUB_ECHO } from './servers'
import {
  rowProxyInput,
  rowUrlInput,
  applyAllButton,
  launchBatch,
  liveCount,
  installVerifiedCapture,
  getVerified,
  nonLoopbackHost,
  setIpEchoUrl,
} from './helpers'

/**
 * Track A — proxy parsing + the launch pipeline.
 * Each test is self-contained: a fresh Electron app + fresh temp userData
 * (fixtures.ts), an offline IP-echo stub, and a real tagging proxy.
 */

test.describe('proxy parsing + Apply All', () => {
  // Both supported proxy formats parse and launch; a malformed line is skipped.
  // Driven through the advanced table + "Apply All" (handleApply), so this also
  // asserts the button launches exactly the right number of cells.
  test('both formats launch, malformed line skips, Apply All count is correct', async ({
    mainWindow,
    cells,
    ipEcho,
    startProxy,
  }) => {
    const proxy = await startProxy('ok')

    // slot 0 — colon format `host:port`
    await rowProxyInput(mainWindow, 0).fill(proxy.hostPort)
    await rowUrlInput(mainWindow, 0).fill(`${ipEcho.url}?c=0`)
    await rowUrlInput(mainWindow, 0).press('Enter')

    // slot 1 — at-format `user:pass@host:port`
    await rowProxyInput(mainWindow, 1).fill(`user:pass@${proxy.hostPort}`)
    await rowUrlInput(mainWindow, 1).fill(`${ipEcho.url}?c=1`)
    await rowUrlInput(mainWindow, 1).press('Enter')

    // slot 2 — malformed proxy, no URL → must be skipped entirely
    await rowProxyInput(mainWindow, 2).fill('this-is-not-a-proxy')

    await applyAllButton(mainWindow).click()

    // Exactly two cells launch (slots 0 + 1); the malformed/url-less slot 2 skips.
    await expect.poll(() => liveCount(mainWindow), { timeout: 20_000 }).toBe(2)

    // Both valid cells reach their assigned pages over CDP.
    const p0 = await cells.waitForCell('c=0')
    const p1 = await cells.waitForCell('c=1')
    expect(p0.url()).toContain('c=0')
    expect(p1.url()).toContain('c=1')
    expect(cells.pages()).toHaveLength(2)
  })
})

test.describe('per-cell launch result', () => {
  // Each launched cell loads its own assigned URL *through the proxy* and the app
  // reports the expected exit IP. The echo server is bound to a non-loopback
  // interface IP so Chromium does NOT bypass the proxy for it — closing the gap
  // where a loopback echo couldn't distinguish "went through the proxy" from
  // "hit the stub directly." We then assert the tagging proxy actually saw each
  // cell's request (proxy.requests), and read the exit IP per cell over CDP.
  test('each cell loads its assigned URL through the proxy and reports the expected exit IP', async ({
    mainWindow,
    cells,
    startProxy,
  }) => {
    const host = nonLoopbackHost()
    test.skip(
      host === null,
      'No non-loopback IPv4 interface (e.g. --network none / offline box); ' +
        'Chromium bypasses the proxy for loopback, so proxy-path cannot be proven here.',
    )
    const echo = await startIpEchoStub(STUB_ECHO, host!)
    try {
      const proxy = await startProxy('ok')
      // Route the app's verification fetch at the non-loopback echo too, so the
      // reported exit IP is genuinely fetched through the proxy.
      await setIpEchoUrl(mainWindow, echo.url)
      await installVerifiedCapture(mainWindow)

      const items = [0, 1, 2].map((i) => ({
        slotIndex: i,
        proxyLine: proxy.hostPort,
        url: `${echo.url}?cell=${i}`,
      }))
      await launchBatch(mainWindow, items)

      for (const i of [0, 1, 2]) {
        const page = await cells.waitForCell(`cell=${i}`)
        // Loaded its own assigned URL (distinct per cell).
        expect(page.url()).toContain(`cell=${i}`)
        // The destination saw the stub's exit IP (the echo body, via CDP).
        await expect
          .poll(() => page.evaluate(() => document.documentElement.innerText))
          .toContain('203.0.113.7')
        // The app's own proxy verification reports the same exit IP.
        await expect
          .poll(() => getVerified(mainWindow, i).then((v) => v?.ip))
          .toBe('203.0.113.7')
        expect((await getVerified(mainWindow, i))?.dead).toBe(false)
        // The proxy was genuinely in the path: it recorded this cell's request.
        await expect
          .poll(() => proxy.requests.some((r) => r.url.includes(`cell=${i}`)))
          .toBe(true)
      }
    } finally {
      await echo.close()
    }
  })
})
