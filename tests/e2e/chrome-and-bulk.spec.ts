/**
 * Per-cell re-verify + bulk controls, reconciled to the redesign.
 *
 *   1. Re-verify moved from the cell chrome to the inspector's "Re-test" button:
 *      focus a cell, re-test → exactly one more IP-echo hit, no relaunch.
 *   2. Bulk cluster: toolbar "Verify all" re-checks every live cell and "Mute all
 *      cells" mutes them; bulk Close lives in the table's select-mode bulk bar.
 *   3. Filtering to zero (toolbar search) reads as an empty STATE ("No cells
 *      match…") with a one-click "Clear filter" escape, not a broken empty body.
 *
 * Deterministic + offline (loopback IP-echo stub). Run: npx playwright test chrome-and-bulk
 */
import { test, expect } from './fixtures'
import type { ElectronApplication, Page } from '@playwright/test'
import { setGrid, launchCell, waitForLive, liveCount, delay } from './perf-helpers'
import { installVerifiedSink, waitForVerified } from './resilience-helpers'

/** A wide window so the toolbar's bulk cluster stays expanded (not collapsed
 *  into the compact overflow). Mirrors the visual/a11y harness size. */
const widen = (app: ElectronApplication): Promise<void> =>
  app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows()[0]
    w.setContentSize(1600, 1000)
    w.center()
  })

const mutedCount = (w: Page): Promise<number> =>
  w.evaluate(async () => (await window.panoptly.getGridState()).cells.filter((c) => c.muted).length)

test('inspector Re-test re-checks just that cell (a fresh IP-echo hit, no relaunch)', async ({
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

  // Focus the cell so the inspector shows it — click the DOM chrome strip (the
  // native body view sits below it), not the tile centre.
  await mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]').click({ position: { x: 30, y: 12 } })
  const retest = mainWindow.getByTestId('inspector').getByRole('button', { name: 'Re-test' })
  await expect(retest).toBeVisible()

  const before = ipEcho.hits
  await retest.click()
  // The click triggers exactly one more verification fetch (no auto-poll fires in
  // this window), so the echo is hit again — proof the re-verify ran.
  await expect.poll(() => ipEcho.hits).toBeGreaterThan(before)
})

test('the bulk cluster verifies + mutes (toolbar) and closes (select mode) every live cell', async ({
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

  // Verify all (toolbar) — both live cells re-check (two more echo hits).
  const before = ipEcho.hits
  await mainWindow.getByRole('button', { name: 'Verify all', exact: true }).click()
  await expect.poll(() => ipEcho.hits).toBeGreaterThanOrEqual(before + 2)

  // Mute all (toolbar) — both cells mute; the control flips to its inverse.
  await mainWindow.getByRole('button', { name: 'Mute all cells', exact: true }).click()
  await expect.poll(() => mutedCount(mainWindow)).toBe(2)
  await expect(mainWindow.getByRole('button', { name: 'Unmute all cells', exact: true })).toBeVisible()

  // Close — select every row in the Table view and close them via the bulk bar.
  await mainWindow.getByTestId('advanced-toggle').click()
  await mainWindow.getByRole('button', { name: 'Select' }).click()
  await mainWindow.getByRole('checkbox', { name: 'Select all' }).check()
  await mainWindow.getByTestId('bulk-bar').getByRole('button', { name: 'Close', exact: true }).click()
  await expect.poll(() => liveCount(mainWindow)).toBe(0)
})

test('searching to zero rows shows the empty STATE with a one-click escape', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(60_000)
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?aaa`)
  await waitForLive(mainWindow, 1)

  await mainWindow.getByTestId('advanced-toggle').click()
  const table = mainWindow.getByTestId('table-view')
  const search = mainWindow.getByRole('textbox', { name: 'Search cells' })

  // A search that matches the one cell → still shown (no empty state).
  await search.fill('aaa')
  await search.press('Enter')
  await expect(table.getByText(/No cells match/)).toHaveCount(0)

  // A search that matches nothing → the filtered empty STATE.
  await search.fill('zzz-no-such-cell')
  await search.press('Enter')
  await expect(table.getByText(/No cells match/)).toBeVisible()

  // The escape hatch restores the rows.
  await mainWindow.getByRole('button', { name: 'Clear filter' }).click()
  await expect(table.getByText(/No cells match/)).toHaveCount(0)
})
