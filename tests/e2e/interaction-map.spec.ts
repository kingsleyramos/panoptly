import { test, expect } from './fixtures'

/**
 * Happy-path walk of the interaction map's most-clicked controls (view bar +
 * toolbar + the dialogs they open). This is the "click everything" regression
 * net that the targeted flow specs don't provide: each documented control is
 * clicked and asserted to produce the documented result, so broken/inconsistent
 * wiring surfaces here instead of in manual QA.
 *
 * Source of truth: docs/design/project/interaction-map.md
 * (§6.2 toolbar, §6.5 view bar, §7 the surfaces those open).
 */

test.describe('interaction-map: view switch (Grid / Split / Table)', () => {
  test('the three segmented toggles switch the active view', async ({ mainWindow: win }) => {
    // The table pane is the reliable signal for the active view: present in Table
    // and Split, absent in Grid.
    const table = win.getByTestId('table-view')

    await expect(table).toBeHidden() // default = Grid

    await win.getByTestId('advanced-toggle').click() // Table
    await expect(table).toBeVisible()

    await win.getByTestId('grid-toggle').click() // back to Grid
    await expect(table).toBeHidden()

    await win.getByTestId('split-toggle').click() // Split shows the table pane over the grid
    await expect(table).toBeVisible()
  })
})

test.describe('interaction-map: view-bar controls', () => {
  test('Columns (table view) opens the Column-visibility modal', async ({ mainWindow: win }) => {
    await win.getByTestId('advanced-toggle').click()
    await win.getByRole('button', { name: 'Columns' }).click()
    const dialog = win.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Column visibility')).toBeVisible()
  })

  test('Select is offered in every view and toggles select mode', async ({ mainWindow: win }) => {
    const select = (): ReturnType<typeof win.getByRole> => win.getByRole('button', { name: 'Select' })
    await expect(select()).toBeVisible() // Grid
    await select().click()
    await expect(select()).toHaveAttribute('aria-pressed', 'true')
    await select().click()
    await expect(select()).toHaveAttribute('aria-pressed', 'false')

    await win.getByTestId('split-toggle').click()
    await expect(select()).toBeVisible() // Split

    await win.getByTestId('advanced-toggle').click()
    await expect(select()).toBeVisible() // Table
  })

  test('Export opens Results in Table view and Workspace in Grid view', async ({ mainWindow: win }) => {
    await win.getByTestId('advanced-toggle').click()
    await win.getByRole('button', { name: 'Export…' }).click()
    await expect(win.getByRole('dialog').getByText('Export Results')).toBeVisible()
    await win.keyboard.press('Escape')

    await win.getByTestId('grid-toggle').click()
    await win.getByRole('button', { name: 'Export…' }).click()
    await expect(win.getByRole('dialog').getByText('Export Workspace')).toBeVisible()
  })
})

test.describe('interaction-map: toolbar', () => {
  test('the Settings gear opens the Settings dialog', async ({ mainWindow: win }) => {
    await win.getByRole('button', { name: 'Settings' }).click()
    const dialog = win.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('heading', { name: 'Settings' })).toBeVisible()
  })

  test('Launch opens the Import sheet (three paste columns)', async ({ mainWindow: win }) => {
    await win.getByTestId('launch-button').click()
    const dialog = win.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Launch from list')).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'Labels' })).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'Proxies' })).toBeVisible()
    await expect(win.getByRole('textbox', { name: 'URLs' })).toBeVisible()
  })
})
