/**
 * Table view "Result" column: the main-frame HTTP status of the live page,
 * plumbed from the main process's did-navigate (httpResponseCode) through the
 * cell nav-state payload. Asserts the real end-to-end path against the offline
 * content server (which answers 200).
 */
import { test, expect } from './fixtures'
import { startContentServer, type ContentServer } from './servers'
import { setGridSize, launchBatch } from './helpers'
import type { Page } from '@playwright/test'

let content: ContentServer
test.beforeAll(async () => {
  content = await startContentServer()
})
test.afterAll(async () => {
  await content.close()
})

async function waitLive(win: Page, n: number): Promise<void> {
  await win.waitForFunction(
    async (want) => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length >= want,
    n,
    { timeout: 30000 },
  )
}

test('Table Result column shows the live page HTTP status', async ({ mainWindow: win }) => {
  test.setTimeout(120_000)
  await setGridSize(win, 1, 1)
  await launchBatch(win, [{ slotIndex: 0, proxyLine: '', url: `${content.url}res` }])
  await waitLive(win, 1)

  // Switch to Table view (advanced-toggle), then read the row's Result badge.
  await win.getByTestId('toolbar').getByTestId('advanced-toggle').click()
  await win.getByTestId('table-view').waitFor({ state: 'visible', timeout: 5000 })

  // The Result badge appears once the nav-state (with httpStatus) reaches the
  // renderer — poll until it does.
  const resultBadge = win.locator('table tbody tr').first().locator('[class*="resultBadge"]')
  await expect(resultBadge).toHaveText('200', { timeout: 15000 })
})
