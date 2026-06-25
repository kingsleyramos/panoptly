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
  })

  test('the lead empty-pad quick-add creates an empty cell (default name, no URL)', async ({ mainWindow }) => {
    await mainWindow.getByTestId('grid-toggle').click()
    // The lead pad's "+ Add cell" makes one placeholder cell inline.
    await mainWindow.getByRole('button', { name: 'Add cell' }).click()
    const tiles = mainWindow.getByTestId('cell-tile')
    await expect(tiles).toHaveCount(1)
    // It is a placeholder (not yet launched) — no live browser behind it.
    await expect(mainWindow.locator('[data-testid="cell-tile"][data-live="true"]')).toHaveCount(0)
    // The window stays a full C×R; the new cell took one slot, so one fewer pad.
    await expect(mainWindow.getByTestId('empty-pad')).toHaveCount(DEFAULT_GRID_ROWS * DEFAULT_GRID_COLS - 1)
  })
})
