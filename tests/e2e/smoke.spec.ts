import { test, expect } from './fixtures'
import { DEFAULT_GRID_ROWS, DEFAULT_GRID_COLS } from '../../src/shared/constants'

test.describe('smoke', () => {
  test('app launches with toolbar and the default grid', async ({ mainWindow }) => {
    // Toolbar renders (data-testid, not a fragile Griffel class).
    const toolbar = mainWindow.getByTestId('toolbar')
    await expect(toolbar).toBeVisible()
    await expect(toolbar.getByText('Panoptly')).toBeVisible()

    // M2 — the primary "Launch all" stays in its fixed launch-bar slot in EVERY
    // state, including while the per-cell setup table is open.
    await expect(mainWindow.getByTestId('launch-button')).toBeVisible()
    await toolbar.getByTestId('advanced-toggle').click()
    await expect(mainWindow.getByTestId('launch-button')).toBeVisible()

    // Default grid renders one tile per slot, all empty (nothing launched).
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-live="true"]')).toHaveCount(0)
  })
})
