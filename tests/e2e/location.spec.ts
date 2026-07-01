import { test, expect } from './fixtures'
import { startContentServer, type ContentServer } from './servers'
import { findLocation } from '../../src/shared/locations'
import { setGridSize, launchBatch, setLocation, setIdentity } from './helpers'

/**
 * QA-0.3 — location override, the browser-signal parts that are mockable. Now all
 * engine-level via the same CDP Emulation.* commands Chrome DevTools uses:
 *   • navigator.geolocation reports the chosen city's lat/lng — and is UNDETECTABLE
 *     (getCurrentPosition is still native code, not a JS shim);
 *   • the 3-state posture: Block → PERMISSION_DENIED, Unavailable → POSITION_UNAVAILABLE;
 *   • the language axis is decoupled from geo (Tokyo coords + fr-FR);
 *   • custom lat/lng (any point on Earth);
 *   • Accept-Language reflects the language axis;
 *   • the cell timezone matches the location (H-4).
 * IP-based geo (0.3.4) genuinely needs a live regional proxy and is in the manual pass.
 */

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

const getPos = () =>
  new Promise<{ lat: number; lng: number }>((res) =>
    navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude })),
  )
const getErr = () =>
  new Promise<number>((res) => navigator.geolocation.getCurrentPosition(() => res(0), (e) => res(e.code)))

test.describe('location override', () => {
  test('navigator.geolocation reports the chosen city — and is undetectable', async ({ mainWindow, cells }) => {
    const tokyo = findLocation('jp-tyo')!
    await setLocation(mainWindow, tokyo.id)
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')

    const pos = await page.evaluate(getPos)
    expect(pos.lat).toBeCloseTo(tokyo.lat, 3)
    expect(pos.lng).toBeCloseTo(tokyo.lng, 3)
    // The headline win: engine override, not a JS monkey-patch → still native code.
    const native = await page.evaluate(() => navigator.geolocation.getCurrentPosition.toString())
    expect(native).toContain('[native code]')
  })

  test('Block posture denies geolocation (PERMISSION_DENIED)', async ({ mainWindow, cells }) => {
    await setIdentity(mainWindow, { geoPosture: 'block' })
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')
    await expect.poll(() => page.evaluate(getErr)).toBe(1) // PERMISSION_DENIED
  })

  test('Unavailable posture returns POSITION_UNAVAILABLE', async ({ mainWindow, cells }) => {
    await setIdentity(mainWindow, { geoPosture: 'unavailable' })
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')
    await expect.poll(() => page.evaluate(getErr)).toBe(2) // POSITION_UNAVAILABLE
  })

  test('language is decoupled from geo (Tokyo coords + fr-FR)', async ({ mainWindow, cells }) => {
    const tokyo = findLocation('jp-tyo')!
    await setIdentity(mainWindow, {
      geoPosture: 'spoof',
      geoSource: { kind: 'preset', presetId: 'jp-tyo' },
      locale: 'fr-FR',
    })
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')
    const pos = await page.evaluate(getPos)
    expect(pos.lat).toBeCloseTo(tokyo.lat, 3) // geo still Tokyo
    await expect.poll(() => page.evaluate(() => navigator.language)).toBe('fr-FR')
    expect(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().locale)).toMatch(/^fr/)
  })

  test('custom latitude/longitude spoofs an arbitrary point', async ({ mainWindow, cells }) => {
    await setIdentity(mainWindow, {
      geoPosture: 'spoof',
      geoSource: { kind: 'custom', lat: 12.34, lng: 56.78 },
    })
    await setGridSize(mainWindow, 1, 1)
    await launchBatch(mainWindow, [{ slotIndex: 0, proxyLine: '', url: `${content.url}geo` }])
    const page = await cells.waitForCell('geo')
    const pos = await page.evaluate(getPos)
    expect(pos.lat).toBeCloseTo(12.34, 3)
    expect(pos.lng).toBeCloseTo(56.78, 3)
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
