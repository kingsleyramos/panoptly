/**
 * Exit IP field selector — the inspector's Exit IP section shows a chosen subset
 * of the (now rich) echo fields, toggled via a per-section selector and persisted
 * in uiState. Default is Address / Geo / Latency; version, region, postal,
 * coordinates, timezone, ISP/org, ASN, continent and in-EU are opt-in.
 *
 * The rich fields are DISPLAY-ONLY (proxy-controllable), so this only covers
 * rendering + the selector, not any trust decision. Uses the offline STUB_ECHO
 * (enriched with the ipapi.co fields).
 *
 * Run: npx playwright test exit-ip-fields
 */
import { test, expect } from './fixtures'
import type { Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'

/** The trimmed text of each Exit IP KeyValueRow (e.g. "TimezoneAmerica/Los_Angeles"). */
async function exitIpRows(win: Page): Promise<string[]> {
  return win.evaluate(() => {
    const secs = Array.from(document.querySelectorAll('.inspector__accordion'))
    const exit = secs.find((s) => (s.querySelector('.section-label')?.textContent || '').includes('Exit IP'))
    return exit ? Array.from(exit.querySelectorAll('.key-value-row')).map((r) => (r.textContent || '').trim()) : []
  })
}

test('Exit IP section: default fields, then opt in extras via the selector', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?exitip`)
  await waitForLive(mainWindow, 1)
  await mainWindow.locator('[data-testid="cell-tile"]').first().click({ position: { x: 24, y: 10 } })
  await delay(500)

  // Default set — Address, Geo, Latency; extras absent.
  await expect.poll(() => exitIpRows(mainWindow)).toContain('Address203.0.113.7')
  const def = (await exitIpRows(mainWindow)).join(' | ')
  expect(def).toContain('GeoSan Francisco, California, United States')
  expect(def).toMatch(/Latency\d+ ms/)
  expect(def).not.toContain('Timezone')
  expect(def).not.toContain('ISP / Org')

  // Open the field selector and enable two extras.
  await mainWindow.getByRole('button', { name: 'Choose which Exit IP fields to show' }).click()
  await mainWindow.getByRole('menuitemcheckbox', { name: 'Timezone' }).click()
  await mainWindow.getByRole('menuitemcheckbox', { name: 'ISP / Org' }).click()
  await mainWindow.keyboard.press('Escape')

  await expect.poll(() => exitIpRows(mainWindow).then((r) => r.join(' | '))).toContain('TimezoneAmerica/Los_Angeles')
  const withExtras = (await exitIpRows(mainWindow)).join(' | ')
  expect(withExtras).toContain('ISP / OrgExample ISP Inc')
  // Address / Geo / Latency still present — extras are additive.
  expect(withExtras).toContain('Address203.0.113.7')
})
