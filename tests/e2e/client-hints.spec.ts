import { test, expect } from './fixtures'

/**
 * M-3 — UA client hints must agree with the emulated device. Emulating a device
 * overrides the UA string, but `navigator.userAgentData` used to keep reporting the
 * real platform — a mobile UA with desktop hints is an obvious "this is faked"
 * contradiction. This asserts the override actually takes effect in the cell:
 *   • desktop → a Chrome-on-Windows NavigatorUAData;
 *   • mobile (iPhone Safari) → NO userAgentData, like real Safari.
 */
test('navigator.userAgentData matches the emulated device (M-3)', async ({ mainWindow, cells, ipEcho }) => {
  test.setTimeout(60_000)

  await mainWindow.evaluate(() => window.panoptly.settings.setEmulationMode('desktop'))
  await mainWindow.evaluate(
    (u) => window.panoptly.launchBatch({ items: [{ slotIndex: 0, proxyLine: '', url: u }], concurrency: 1, delayMs: 0 }),
    ipEcho.url,
  )
  const page = await cells.waitForCell('/json')

  const desktop = await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const d = (navigator as unknown as {
            userAgentData?: { platform: string; mobile: boolean; getHighEntropyValues: (h: string[]) => Promise<{ platform: string }> }
          }).userAgentData
          if (!d) return null
          const high = await d.getHighEntropyValues(['platform'])
          return { platform: d.platform, mobile: d.mobile, highPlatform: high.platform }
        }),
      { timeout: 15_000 },
    )
    .toEqual({ platform: 'Windows', mobile: false, highPlatform: 'Windows' })
  void desktop

  // Switch to mobile (Safari) → no client hints at all.
  await mainWindow.evaluate(() => window.panoptly.settings.setEmulationMode('mobile'))
  await mainWindow.evaluate((u) => window.panoptly.cell.loadUrl(0, `${u}?m`), ipEcho.url)
  await expect
    .poll(() => page.evaluate(() => (navigator as unknown as { userAgentData?: unknown }).userAgentData === undefined), {
      timeout: 15_000,
    })
    .toBe(true)
})
