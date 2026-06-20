import { test, expect } from './fixtures'
import { DEFAULT_GRID_ROWS, DEFAULT_GRID_COLS } from '../../src/shared/constants'

test.describe('smoke', () => {
  test('app launches with toolbar and the default grid', async ({ mainWindow }) => {
    // Toolbar renders (data-testid, not a fragile Griffel class).
    const toolbar = mainWindow.getByTestId('toolbar')
    await expect(toolbar).toBeVisible()
    await expect(toolbar.getByText('Panoptly')).toBeVisible()

    // #7 — only one primary "launch all" at a time. The Advanced (config) panel
    // is open by default, so the config table owns the primary launch and the
    // toolbar Launch is hidden; closing Advanced reveals it.
    await expect(mainWindow.getByTestId('launch-button')).toBeHidden()
    await toolbar.getByRole('button', { name: 'Advanced' }).click()
    await expect(mainWindow.getByTestId('launch-button')).toBeVisible()

    // Default grid renders one tile per slot, all empty (nothing launched).
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-live="true"]')).toHaveCount(0)
  })
})
