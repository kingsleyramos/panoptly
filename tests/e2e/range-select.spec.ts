/**
 * #10 — range selection + select-all.
 *  - In Select mode, clicking a cell/row then Shift-clicking another selects the
 *    whole contiguous range between them (display order for the grid, visible /
 *    sorted-filtered order for the table).
 *  - Ctrl/Cmd+A selects every non-empty cell.
 *
 * Run: npx playwright test range-select
 */
import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'

async function launchFive(mainWindow: import('@playwright/test').Page, ipEchoUrl: string): Promise<void> {
  await setGrid(mainWindow, 2, 3)
  await delay(300)
  for (let i = 0; i < 5; i++) await launchCell(mainWindow, i, '', `${ipEchoUrl}?c${i}`)
  await waitForLive(mainWindow, 5)
  await delay(400)
}

test('table: Shift-click range + Ctrl+A select-all', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(120_000)
  await launchFive(mainWindow, ipEcho.url)

  // Table view, then enter Select mode (exiting to table clears it, so select after).
  await mainWindow.getByTestId('advanced-toggle').click()
  await delay(300)
  await mainWindow.getByRole('button', { name: 'Select' }).click()
  await delay(200)

  const rows = mainWindow.locator('.table-view__tr')
  // Scope to data-row checkboxes — the header's "select all" checkbox shares the class.
  const checked = mainWindow.locator('.table-view__tr .table-view__check:checked')
  await expect(rows).toHaveCount(5)

  // Click row 0, Shift-click row 2 → rows 0,1,2 selected (3), rows 3,4 untouched.
  await rows.nth(0).click()
  await rows.nth(2).click({ modifiers: ['Shift'] })
  await expect(checked).toHaveCount(3)

  // Ctrl+A selects all five.
  await mainWindow.keyboard.press('Control+a')
  await expect(checked).toHaveCount(5)
})

test('grid: Shift-click range + Ctrl+A select-all', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(120_000)
  await launchFive(mainWindow, ipEcho.url)

  // Grid view + Select mode.
  await mainWindow.getByTestId('grid-toggle').click()
  await delay(200)
  await mainWindow.getByRole('button', { name: 'Select' }).click()
  await delay(200)

  const tile = (slot: number): import('@playwright/test').Locator =>
    mainWindow.locator(`[data-testid="cell-tile"][data-slot="${slot}"]`)
  const selected = mainWindow.locator('[data-testid="cell-tile"][data-selected="true"]')

  // Click tile 0 (top-left chrome, away from its action buttons), Shift-click tile 2.
  await tile(0).click({ position: { x: 24, y: 8 } })
  await tile(2).click({ position: { x: 24, y: 8 }, modifiers: ['Shift'] })
  await expect(selected).toHaveCount(3) // slots 0,1,2

  // Ctrl+A selects all five live cells.
  await mainWindow.keyboard.press('Control+a')
  await expect(selected).toHaveCount(5)
})

test('grid: Shift-clicking a cell BODY (native view) range-selects via the agent', async ({ ipEcho, mainWindow, cells }) => {
  test.setTimeout(120_000)
  await launchFive(mainWindow, ipEcho.url)
  await mainWindow.getByTestId('grid-toggle').click()
  await delay(200)
  await mainWindow.getByRole('button', { name: 'Select' }).click()
  await delay(200)

  const selected = mainWindow.locator('[data-testid="cell-tile"][data-selected="true"]')
  const c0 = await cells.waitForCell('?c0')
  const c3 = await cells.waitForCell('?c3')

  // A press inside the cell's web body flows agent → main → renderer; the modifier
  // rides along, so anchor(c0) + Shift-click(c3) selects the 0..3 range (4 cells).
  // (mouse.click ignores a `modifiers` option, so hold Shift on the keyboard.)
  await c0.mouse.click(40, 40)
  await delay(150)
  await c3.keyboard.down('Shift')
  await c3.mouse.click(40, 40)
  await c3.keyboard.up('Shift')
  await expect(selected).toHaveCount(4)
})
