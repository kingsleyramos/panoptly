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

    // Default grid renders one tile per slot, all empty (nothing launched).
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS)
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-live="true"]')).toHaveCount(0)
  })
})
