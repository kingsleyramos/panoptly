import { test, expect } from './fixtures'
import { startIpEchoStub, STUB_ECHO } from './servers'
import { setIpEchoUrl } from './helpers'

/**
 * M-13 — per-cell identity. By default a cell AUTO-spoofs an identity matching its
 * OWN proxy's exit country (so a JP-proxy cell looks like Tokyo) instead of all
 * cells sharing one global location. A per-cell override forces a chosen location
 * for locale testing; resetting it returns to auto.
 */
test('a proxied cell auto-matches its proxy country, and a per-cell override forces a locale (M-13)', async ({
  mainWindow,
  cells,
  startProxy,
}) => {
  test.setTimeout(60_000)
  const proxy = await startProxy('ok')
  // Echo reports a JAPAN exit (distinct from the host locale).
  const jpEcho = await startIpEchoStub({ ...STUB_ECHO, country_code: 'JP', country_name: 'Japan', city: 'Tokyo' })
  try {
    await setIpEchoUrl(mainWindow, jpEcho.url)
    await mainWindow.evaluate(
      (a) => window.panoptly.launchBatch({ items: [{ slotIndex: 0, proxyLine: a.p, url: a.u }], concurrency: 1, delayMs: 0 }),
      { u: jpEcho.url, p: proxy.hostPort },
    )
    const page = await cells.waitForCell('/json')

    // AUTO: after verify learns JP, the cell's identity matches Tokyo.
    await expect.poll(() => page.evaluate(() => navigator.language), { timeout: 20_000 }).toBe('ja-JP')
    expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe('Asia/Tokyo')

    // OVERRIDE: force this cell to France for locale testing.
    await mainWindow.evaluate(() =>
      window.panoptly.cell.setIdentity(0, {
        geoPosture: 'spoof',
        geoSource: { kind: 'preset', presetId: 'fr-par' },
      }),
    )
    await expect.poll(() => page.evaluate(() => navigator.language), { timeout: 10_000 }).toBe('fr-FR')
    expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone)).toBe('Europe/Paris')

    // RESET: back to auto (Tokyo) by clearing the override.
    await mainWindow.evaluate(() => window.panoptly.cell.setIdentity(0, null))
    await expect.poll(() => page.evaluate(() => navigator.language), { timeout: 10_000 }).toBe('ja-JP')
  } finally {
    await jpEcho.close()
  }
})
