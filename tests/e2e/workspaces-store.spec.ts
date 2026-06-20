/**
 * Named-workspace store (A) — the list is owned by main (userData/workspaces.json,
 * window.panoptly.workspace.*), replacing the renderer localStorage. Proves the
 * IPC round-trip + upsert-by-name + delete persist across calls (i.e. to disk).
 *
 * Run: npx playwright test workspaces-store
 */
import { test, expect } from './fixtures'
import type { Workspace } from '../../src/shared/workspaces'

const list = (win: import('@playwright/test').Page): Promise<Workspace[]> =>
  win.evaluate(() => window.panoptly.workspace.list())

test('main-owned workspace store round-trips save / upsert / delete', async ({ mainWindow }) => {
  // Save a workspace from the current snapshot.
  const afterSave = await mainWindow.evaluate(async () => {
    const snap = await window.panoptly.session.snapshot()
    return window.panoptly.workspace.save('Store Test WS', snap)
  })
  expect(afterSave.some((w) => w.name === 'Store Test WS')).toBe(true)

  // A fresh list() (which re-reads the file) still has it → persisted to disk.
  expect((await list(mainWindow)).some((w) => w.name === 'Store Test WS')).toBe(true)

  // Saving the same NAME upserts (no duplicate).
  await mainWindow.evaluate(async () =>
    window.panoptly.workspace.save('Store Test WS', await window.panoptly.session.snapshot()),
  )
  const listed = await list(mainWindow)
  expect(listed.filter((w) => w.name === 'Store Test WS')).toHaveLength(1)

  // Delete by id removes it.
  const id = listed.find((w) => w.name === 'Store Test WS')!.id
  const afterDelete = await mainWindow.evaluate((i) => window.panoptly.workspace.delete(i), id)
  expect(afterDelete.some((w) => w.name === 'Store Test WS')).toBe(false)
  expect((await list(mainWindow)).some((w) => w.name === 'Store Test WS')).toBe(false)
})
