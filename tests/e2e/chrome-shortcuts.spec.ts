/**
 * Standard browser keyboard shortcuts act on the focused cell — back (Alt+Left),
 * forward (Alt+Right), reload (Ctrl/Cmd+R). Two paths cover the two focus states:
 *   - the cell's PAGE focused (you clicked into it) → main-side before-input-event
 *   - the cell's TILE focused (clicked/arrowed to the tile) → the app window's keydown
 * This spec drives the renderer/tile path (deterministic over CDP); the page path
 * uses the same nav IPC and needs real OS focus, so it's not exercised here.
 *
 * Run: npx playwright test chrome-shortcuts
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'

test('Alt+Left / Alt+Right navigate the focused cell; Ctrl+R reloads it', async ({ ipEcho, cells, mainWindow }) => {
  test.setTimeout(90_000)
  await setGrid(mainWindow, 1, 1)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?sc-a`)
  await waitForLive(mainWindow, 1)
  await cells.waitForCell('?sc-a')
  const urls = (): string => cells.pages().map((p) => p.url()).join(' ')

  // Build history, then focus the cell TILE (its chrome strip, not the native body).
  await mainWindow.evaluate((u) => window.panoptly.cell.loadUrl(0, u), `${ipEcho.url}?sc-b`)
  await expect.poll(urls).toContain('?sc-b')
  await mainWindow.locator('[data-testid="cell-tile"]').first().click({ position: { x: 24, y: 10 } })
  await delay(200)

  // Back / forward.
  await mainWindow.keyboard.press('Alt+ArrowLeft')
  await expect.poll(urls, { timeout: 8000 }).toContain('?sc-a')
  await mainWindow.keyboard.press('Alt+ArrowRight')
  await expect.poll(urls, { timeout: 8000 }).toContain('?sc-b')

  // Reload: Ctrl+R fires a fresh page load on the focused cell.
  const cellPage = cells.pages()[0]
  await mainWindow.locator('[data-testid="cell-tile"]').first().click({ position: { x: 24, y: 10 } })
  const reloaded = cellPage.waitForEvent('load', { timeout: 8000 }).then(() => true).catch(() => false)
  await mainWindow.keyboard.press('Control+r')
  expect(await reloaded).toBe(true)
})
