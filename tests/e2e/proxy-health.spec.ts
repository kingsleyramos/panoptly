import { test, expect } from './fixtures'
import { startIpEchoStub, STUB_ECHO } from './servers'
import { nonLoopbackHost, setIpEchoUrl, testProxies } from './helpers'

/**
 * QA-1.1 — pre-launch proxy health test (M13), re-expressed against mocks.
 * `testProxies` probes each line on a throwaway session and categorises the
 * result. The echo is bound to a non-loopback IP so the probe genuinely traverses
 * the proxy (Chromium bypasses loopback) — otherwise auth/timeout could never be
 * observed. Real-proxy variants (exit-IP geo by region, live latency) live in the
 * manual pass.
 */

test.describe('proxy health test (M13)', () => {
  test('categorises ok / auth / timeout / invalid lines', async ({ mainWindow, startProxy }) => {
    const host = nonLoopbackHost()
    test.skip(
      host === null,
      'No non-loopback IPv4 interface; proxy auth/timeout cannot be exercised against loopback.',
    )
    const echo = await startIpEchoStub(STUB_ECHO, host!)
    try {
      await setIpEchoUrl(mainWindow, echo.url)
      const ok = await startProxy('ok')
      const auth = await startProxy('auth407')
      const timeout = await startProxy('timeout')

      const results = await testProxies(mainWindow, [
        ok.hostPort,
        auth.hostPort,
        timeout.hostPort,
        'this-is-not-a-proxy',
      ])
      const byLine = Object.fromEntries(results.map((r) => [r.line, r]))

      expect(byLine[ok.hostPort]).toMatchObject({ ok: true, ip: '203.0.113.7' })
      expect(byLine[auth.hostPort]).toMatchObject({ ok: false, error: 'auth' })
      expect(byLine[timeout.hostPort]).toMatchObject({ ok: false, error: 'timeout' })
      expect(byLine['this-is-not-a-proxy']).toMatchObject({ ok: false, error: 'invalid' })
    } finally {
      await echo.close()
    }
  })

  // QA-1.1.2 / 1.1.4 — a larger batch runs in bounded waves and stays responsive;
  // invalid lines are flagged, not fatal. Uses invalid lines so it's fast/offline.
  test('runs a larger batch without hanging and flags every invalid line', async ({
    mainWindow,
  }) => {
    const lines = Array.from({ length: 12 }, (_, i) => `bad-line-${i}`)
    const results = await testProxies(mainWindow, lines)
    expect(results).toHaveLength(12)
    expect(results.every((r) => !r.ok && r.error === 'invalid')).toBe(true)
  })
})
