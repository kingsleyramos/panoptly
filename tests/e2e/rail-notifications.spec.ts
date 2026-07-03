import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'

// #8 — notifications no longer pop up over the content; they land in the
// workspace rail's Notifications list (under Launch presets), most-recent first,
// with an Undo action where the source provided one (e.g. a deleted preset).

test('rail notifications: appear, stack newest-first, Undo, and Clear', async ({ ipEcho, mainWindow }) => {
  test.setTimeout(120_000)
  await setGrid(mainWindow, 2, 2)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?one`)
  await waitForLive(mainWindow, 1)
  await delay(300)

  // The old bottom-right popup stack is gone.
  await expect(mainWindow.locator('.toaster')).toHaveCount(0)

  const items = mainWindow.locator('.notifications__item')
  const presetRow = mainWindow.locator('.workspace-rail__row-name', { hasText: 'Nightly' })

  // Empty to start.
  await expect(items).toHaveCount(0)
  await expect(mainWindow.getByText('No notifications yet.')).toBeVisible()

  // Saving a preset from the rail records a success notification.
  await mainWindow.getByRole('button', { name: /Save current grid/ }).click()
  const nameInput = mainWindow.getByRole('textbox', { name: 'Preset name' })
  await nameInput.fill('Nightly')
  await nameInput.press('Enter')
  await expect(items).toHaveCount(1)
  await expect(items.first().locator('.notifications__title')).toHaveText(/Saved preset "Nightly"/)

  // Deleting it records a second notification WITH an Undo action, stacked on top.
  await presetRow.hover()
  await mainWindow.getByRole('button', { name: 'Delete preset Nightly', exact: true }).click()
  await expect(items).toHaveCount(2)
  await expect(items.first().locator('.notifications__title')).toHaveText(/Deleted preset "Nightly"/)
  await expect(presetRow).toHaveCount(0) // preset really gone from the list

  // Undo from the rail restores the preset and drops that notification.
  await items.first().locator('.notifications__action').click()
  await expect(presetRow).toHaveCount(1) // preset back in the Launch-presets list
  await expect(items.first().locator('.notifications__title')).toHaveText(/Saved preset "Nightly"/)

  // Clear empties the whole list.
  await mainWindow.locator('.notifications__clear').click()
  await expect(items).toHaveCount(0)
  await expect(mainWindow.getByText('No notifications yet.')).toBeVisible()
})
