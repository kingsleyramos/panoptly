/**
 * Cell-chrome + bulk controls (Round-1 #23 / #24 / #27).
 *
 *   1. In-chrome re-verify: the per-cell ✓ button re-checks that one proxy (a real
 *      hit on the IP-echo), no relaunch.
 *   2. The config toolbar's bulk-action cluster: Verify All re-checks every live
 *      cell, Mute All mutes them, Close All (two-step) closes them.
 *   3. Filtered-to-zero reads as an empty STATE ("No slots match…") with a
 *      one-click escape back, not a broken empty body.
 *
 * Deterministic + offline (loopback IP-echo stub). Run: npx playwright test chrome-and-bulk
 */
import { test, expect } from './fixtures'
import type { ElectronApplication, Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, liveCount, delay } from './perf-helpers'
import { rowUrlInput } from './helpers'
import { installVerifiedSink, waitForVerified } from './resilience-helpers'

/** Force a wide window so the toolbar's bulk cluster stays expanded (not collapsed
 *  into the compact "Actions" overflow). Mirrors the visual/a11y harness size. */
const widen = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setContentSize(1600, 1000)
    w.center()
  })

const mutedCount = (w: Page): Promise<number> =>
  w.evaluate(async () => (await window.panoptly.getGridState()).cells.filter((c) => c.muted).length)

test('in-chrome re-verify re-checks just that cell (a fresh IP-echo hit, no relaunch)', async ({
  ipEcho,
  mainWindow,
}) => {
  test.setTimeout(60_000)
  await installVerifiedSink(mainWindow)
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, '198.51.100.5:8080', `${ipEcho.url}?reverify`)
  await waitForLive(mainWindow, 1)
  await waitForVerified(mainWindow, 0) // the launch's own verification settled

  const reverify = mainWindow.getByRole('button', { name: 'Re-verify proxy' })
  await expect(reverify).toBeVisible()

  const before = ipEcho.hits
  await reverify.click()
  // The click triggers exactly one more verification fetch (no auto-poll fires in
  // this window), so the echo is hit again — proof the re-verify ran.
  await expect.poll(() => ipEcho.hits).toBeGreaterThan(before)
})

test('the bulk-action cluster verifies, mutes and closes every live cell', async ({
  electronApp,
  ipEcho,
  mainWindow,
}) => {
  test.setTimeout(90_000)
  await widen(electronApp)
  await installVerifiedSink(mainWindow)
  await setGrid(mainWindow, 1, 2)
  await delay(300)
  await launchCell(mainWindow, 0, '198.51.100.5:8080', `${ipEcho.url}?bulk0`)
  await launchCell(mainWindow, 1, '198.51.100.6:8080', `${ipEcho.url}?bulk1`)
  await waitForLive(mainWindow, 2)
  await waitForVerified(mainWindow, 0)
  await waitForVerified(mainWindow, 1)

  // Verify All — both live cells re-check (two more echo hits).
  const before = ipEcho.hits
  await mainWindow.getByRole('button', { name: 'Verify All', exact: true }).click()
  await expect.poll(() => ipEcho.hits).toBeGreaterThanOrEqual(before + 2)

  // Mute All — both cells mute; the control flips to its inverse.
  await mainWindow.getByRole('button', { name: 'Mute All', exact: true }).click()
  await expect.poll(() => mutedCount(mainWindow)).toBe(2)
  await expect(mainWindow.getByRole('button', { name: 'Unmute All', exact: true })).toBeVisible()

  // Close All — a deliberate two-step (arm → confirm) so it can't fire by accident.
  await mainWindow.getByRole('button', { name: /^Close All$/ }).click()
  await mainWindow.getByRole('button', { name: /^Confirm Close/ }).click()
  await expect.poll(() => liveCount(mainWindow)).toBe(0)
})

test('filtering to zero rows shows the empty STATE with a one-click escape', async ({ mainWindow }) => {
  test.setTimeout(60_000)
  await setGrid(mainWindow, 1, 1)
  await delay(300)

  // Store a URL on the (empty) slot so the URL filter has a value to pick.
  await rowUrlInput(mainWindow, 0).fill('https://aaa.test')
  await rowUrlInput(mainWindow, 0).press('Enter')

  // Filter URL = that value → the one row matches (still shown).
  await mainWindow.getByRole('button', { name: 'URL', exact: true }).click()
  await mainWindow.getByRole('menuitemcheckbox', { name: 'https://aaa.test' }).click()
  await mainWindow.keyboard.press('Escape') // close the filter menu
  await expect(mainWindow.getByText('No slots match the current filters.')).toHaveCount(0)

  // Change the URL out from under the active filter → zero matches → empty STATE.
  await rowUrlInput(mainWindow, 0).fill('https://bbb.test')
  await rowUrlInput(mainWindow, 0).press('Enter')
  await expect(mainWindow.getByText('No slots match the current filters.')).toBeVisible()

  // The escape hatch restores the rows.
  await mainWindow.getByRole('button', { name: 'Clear filters' }).click()
  await expect(mainWindow.getByText('No slots match the current filters.')).toHaveCount(0)
  await expect(rowUrlInput(mainWindow, 0)).toBeVisible()
})
