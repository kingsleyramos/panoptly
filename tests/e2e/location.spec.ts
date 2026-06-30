import { test, expect } from './fixtures'
import { startContentServer, type ContentServer } from './servers'
import { findLocation } from '../../src/shared/locations'
import { setGridSize, launchBatch, setLocation } from './helpers'

/**
 * QA-0.3 — location override, the browser-signal parts that are mockable:
 *   • 0.3.2 navigator.geolocation reports the chosen city's lat/lng;
 *   • 0.3.3 Accept-Language reflects the city's locale.
 * 0.3.4 (IP-based geo follows the proxy exit region) genuinely needs a live
 * regional proxy and is in the manual pass.
 */

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

test.describe('location override', () => {
  test('navigator.geolocation reports the chosen city', async ({ mainWindow, cells }) => {
    const tokyo = findLocation('jp-tyo')!
    await setLocation(mainWindow, tokyo.id)
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')

    const pos = await page.evaluate(
      () =>
        new Promise<{ lat: number; lng: number }>((res) =>
          navigator.geolocation.getCurrentPosition((p) =>
            res({ lat: p.coords.latitude, lng: p.coords.longitude }),
          ),
        ),
    )
    expect(pos.lat).toBeCloseTo(tokyo.lat, 3)
    expect(pos.lng).toBeCloseTo(tokyo.lng, 3)
  })

  test('Accept-Language reflects the city locale', async ({ mainWindow, cells, ipEcho }) => {
    const paris = findLocation('fr-par')! // locale fr-FR
    await setLocation(mainWindow, paris.id)
    await setGridSize(mainWindow, 1, 1)
    // Load the echo stub (it echoes the request's Accept-Language into the body).
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${ipEcho.url}?lang` }])
    const page = await cells.waitForCell('?lang')

    await expect
      .poll(() => page.evaluate(() => document.documentElement.innerText))
      .toContain(paris.locale)
  })

  // H-4: the cell's JS clock (Intl/Date) must match the spoofed location — an
  // IP-vs-timezone mismatch is a textbook proxy-detection signal. Applied via CDP
  // Emulation.setTimezoneOverride; this asserts the override actually takes effect.
  test('the cell timezone matches the chosen location (H-4)', async ({ mainWindow, cells }) => {
    const tokyo = findLocation('jp-tyo')! // Asia/Tokyo
    await setLocation(mainWindow, tokyo.id)
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}tz` }])
    const page = await cells.waitForCell('tz')

    await expect
      .poll(() => page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone))
      .toBe(tokyo.timezone)
    // Date's offset must agree too (JST = UTC+9, so getTimezoneOffset() = -540).
    const offset = await page.evaluate(() => new Date('2025-01-15T00:00:00Z').getTimezoneOffset())
    expect(offset).toBe(-540)
  })
})
