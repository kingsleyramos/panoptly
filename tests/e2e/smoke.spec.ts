import { test, expect } from './fixtures'
import { DEFAULT_GRID_ROWS, DEFAULT_GRID_COLS } from '../../src/shared/constants'

test.describe('smoke', () => {
  test('app launches with toolbar and the default grid', async ({ mainWindow }) => {
    // Toolbar renders (data-testid, not a fragile generated class). Its identity
    // anchor is the workspace menu (the redesign shows the workspace name there,
    // not the app name).
    const toolbar = mainWindow.getByTestId('toolbar')
    await expect(toolbar).toBeVisible()
    await expect(toolbar.getByRole('button', { name: /Workspace and application menu/ })).toBeVisible()

    // The primary Launch button stays in the toolbar in every view, including Table.
    await expect(mainWindow.getByTestId('launch-button')).toBeVisible()
    await mainWindow.getByTestId('advanced-toggle').click()
    await expect(mainWindow.getByTestId('launch-button')).toBeVisible()
    await mainWindow.getByTestId('grid-toggle').click()

    // Nothing launched → no active browser cells. Empty slots now render as
    // non-interactive EMPTY pads filling the C×R window (cells are empty pads or
    // active browsers — no idle "click to launch" tiles), with one lead pad
    // carrying the quick-launch (+).
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(0)
    await expect(mainWindow.getByTestId('empty-pad')).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS)
    await expect(mainWindow.locator('[data-testid="empty-pad"][data-lead="true"]')).toHaveCount(1)
    // The + Add cell launch control lives ON the lead (first) empty pad — and only
    // there; the other pads are non-interactive.
    await expect(
      mainWindow.locator('[data-testid="empty-pad"][data-lead="true"]').getByRole('button', { name: 'Add cell' }),
    ).toBeVisible()
    await expect(mainWindow.locator('[data-testid="empty-pad"][data-lead="false"] button')).toHaveCount(0)
  })

  test('the lead empty-pad quick-add creates an empty cell (default name, no URL)', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    // The lead (first empty) pad's "+ Add cell" makes one placeholder cell inline.
    await mainWindow
      .locator('[data-testid="empty-pad"][data-lead="true"]')
      .getByRole('button', { name: 'Add cell' })
      .click()
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(1)
    // It is a placeholder (not yet launched) — no live browser behind it.
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-live="true"]')).toHaveCount(0)
    // The window stays a full C×R; the new cell took one slot, so one fewer pad.
    await expect(mainWindow.getByTestId('empty-pad')).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS - 1)
  })

  test('closing a middle cell packs the rest forward (gaps only at the end)', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    // A 1×3 window with three placeholder cells at slots 0, 1, 2.
    await mainWindow.evaluate(() => window.panoptly.grid.setSize(1, 3))
    await mainWindow.evaluate(() => {
      window.panoptly.cell.createPlaceholder({ slotIndex: 0, label: 'A' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 1, label: 'B' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 2, label: 'C' })
    })
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(3)
    const xOf = async (slot: number): Promise<number> =>
      (await mainWindow.locator(`[data-testid="cell-tile"][data-slot="${slot}"]`).boundingBox())!.x
    const xMiddle = await xOf(1) // the middle column's x

    // Close the MIDDLE cell — the third cell (slot 2 identity) should slide into
    // the middle column; no gap is left between the two survivors.
    await mainWindow.evaluate(() => window.panoptly.cell.close(1))
    await expect(tiles).toHaveCount(2)
    expect(Math.round(await xOf(2))).toBe(Math.round(xMiddle))
  })

  test('the Cells sheet pre-fills its columns from the current grid (edit in place)', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    await mainWindow.evaluate(() => {
      window.panoptly.cell.createPlaceholder({ slotIndex: 0, label: 'Alpha' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 1, label: 'Beta' })
    })
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(2)
    // Opening the Cells sheet pre-fills the Labels column with the two cell names
    // (one per line) so you can mass-edit the current grid in place.
    await mainWindow.getByTestId('launch-button').click()
    await expect(mainWindow.getByRole('textbox', { name: 'Labels' })).toHaveValue('Alpha\nBeta')
  })

  test('the Cells sheet Apply edits a label in place and appends a new cell', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    await mainWindow.evaluate(() => {
      window.panoptly.cell.createPlaceholder({ slotIndex: 0, label: 'Alpha' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 1, label: 'Beta' })
    })
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(2)
    // Open the pre-filled sheet, rename line 1 + add a 3rd line, Apply.
    await mainWindow.getByTestId('launch-button').click()
    const labels = mainWindow.getByRole('textbox', { name: 'Labels' })
    await expect(labels).toHaveValue('Alpha\nBeta')
    await labels.fill('Renamed\nBeta\nGamma')
    await mainWindow.getByRole('button', { name: 'Apply' }).click()
    // Rename took effect on the existing cell + the extra line appended (3 cells).
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(3)
    // Re-opening pre-fills from the grid → proves the edits landed on the cells.
    await mainWindow.getByTestId('launch-button').click()
    await expect(mainWindow.getByRole('textbox', { name: 'Labels' })).toHaveValue('Renamed\nBeta\nGamma')
  })

  test('the Launch chevron menu resets the grid — closes every cell (after confirm)', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    await mainWindow.evaluate(() => window.panoptly.grid.setSize(1, 3))
    // Three cells across the window (with labels = per-slot state to clear too).
    await mainWindow.evaluate(() => {
      window.panoptly.cell.createPlaceholder({ slotIndex: 0, label: 'X' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 1, label: 'Y' })
      window.panoptly.cell.createPlaceholder({ slotIndex: 2, label: 'Z' })
    })
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(3)
    // Launch button's chevron menu → Reset grid… → a confirm modal → Reset grid.
    await mainWindow.getByTestId('launch-menu').click()
    await mainWindow.getByRole('menuitem', { name: /Reset grid/ }).click()
    await expect(mainWindow.getByText('Reset grid?')).toBeVisible()
    await mainWindow.getByRole('button', { name: 'Reset grid' }).click()
    // Every cell is gone and the grid is a proper blank again — only empty pads,
    // with the lead pad's + Add cell back.
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(0)
    await expect(mainWindow.getByTestId('empty-pad')).toHaveCount(3)
    await expect(
      mainWindow.locator('[data-testid="empty-pad"][data-lead="true"]').getByRole('button', { name: 'Add cell' }),
    ).toBeVisible()
  })

  test('Pages mode shows one C×R page at a time, flipped by the pager', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    await mainWindow.evaluate(() => window.panoptly.grid.setSize(2, 1)) // 2 cells per page
    await mainWindow.evaluate(() => {
      for (let i = 0; i < 4; i++) window.panoptly.cell.createPlaceholder({ slotIndex: i, label: `C${i}` })
    })
    // Fit (default) shows all four cells.
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(4)

    // Switch to Pages via the sizing dropdown, then close the popover.
    await mainWindow.getByRole('button', { name: 'Grid sizing and scroll' }).click()
    await mainWindow.getByText('Pages').click()
    await mainWindow.keyboard.press('Escape')

    // Only the current page (2 cells) renders; the off-page cells are not in the DOM.
    await expect(mainWindow.getByTestId('cell-tile')).toHaveCount(2)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]')).toHaveCount(1)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="2"]')).toHaveCount(0)

    // The pager appears (pages > 1); flipping to page 2 swaps in the other cells.
    const pager = mainWindow.getByRole('group', { name: 'Pages' })
    await expect(pager).toBeVisible()
    await pager.getByRole('button', { name: 'Next page' }).click()
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="2"]')).toHaveCount(1)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]')).toHaveCount(0)
  })

  test('Snap-scroll shows the window rows and steps a whole row at a time', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    await mainWindow.evaluate(() => window.panoptly.grid.setSize(2, 1)) // 2 rows visible, 1 col
    await mainWindow.evaluate(() => {
      for (let i = 0; i < 6; i++) window.panoptly.cell.createPlaceholder({ slotIndex: i, label: `C${i}` })
    })
    // Switch to Snap-scroll, then close the popover.
    await mainWindow.getByRole('button', { name: 'Grid sizing and scroll' }).click()
    await mainWindow.getByText('Snap-scroll').click()
    await mainWindow.keyboard.press('Escape')

    // Top rows fill the window — the first cell is visible, a lower one is scrolled off.
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]')).toHaveCount(1)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="5"]')).toHaveCount(0)

    // Step down one whole row → the top cell scrolls off, a lower one scrolls in.
    await mainWindow.keyboard.press('PageDown')
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="0"]')).toHaveCount(0)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-slot="2"]')).toHaveCount(1)
  })
})
