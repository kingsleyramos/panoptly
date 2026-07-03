import { test, expect } from './fixtures'
import { setGrid, launchCell, waitForLive, delay } from './perf-helpers'
import type { Page } from '@playwright/test'

// #2 + #6 — the expanded (soloed) cell fills the WHOLE content area in every view
// (Grid, Split, Table), not just the grid band, and carries its own editable URL
// bar so an expanded cell is navigable like a browser tab.
//
// Split/Table were the regressions: the native soloed view already expanded, but
// the DOM table pane (z-9) painted over the solo tile's chrome + URL bar. The fix
// hides the table pane / split divider while soloing and lifts the solo overlay
// above them. We assert on the RENDERER DOM (position + presence), not a
// screenshot, so the check is deterministic.

const solo = (w: Page, on: boolean): Promise<void> =>
  w.evaluate((s) => window.panoptly.cell.solo(s ? 0 : null), on)

/** Geometry + presence of the soloed cell-tile 0 and its URL bar. */
const soloState = (w: Page): Promise<{
  tileTop: number
  tileHeight: number
  hasUrlBar: boolean
  urlBarValue: string | null
  tablePanelPresent: boolean
  splitDividerPresent: boolean
}> =>
  w.evaluate(() => {
    const tile = document.querySelector('[data-testid="cell-tile"][data-slot="0"]')
    const r = tile?.getBoundingClientRect()
    const input = document.querySelector<HTMLInputElement>('.solo-urlbar__input')
    return {
      tileTop: r ? r.top : -1,
      tileHeight: r ? r.height : -1,
      hasUrlBar: !!document.querySelector('.solo-urlbar'),
      urlBarValue: input ? input.value : null,
      tablePanelPresent: !!document.querySelector('.table-panel'),
      splitDividerPresent: !!document.querySelector('.split-divider'),
    }
  })

test('solo expands to the full content area (with a URL bar) across grid / split / table', async ({
  ipEcho,
  mainWindow,
  cells,
}) => {
  test.setTimeout(120_000)
  await setGrid(mainWindow, 2, 2)
  await delay(300)
  await launchCell(mainWindow, 0, '', `${ipEcho.url}?solo`)
  await launchCell(mainWindow, 1, '', `${ipEcho.url}?two`)
  await waitForLive(mainWindow, 2)
  await delay(400)

  const viewportH = mainWindow.viewportSize()?.height ?? 1000

  // Each of the three views must produce the SAME full-area solo. In a broken
  // Split, the tile would be pushed below the table pane (top ≈ 400, height ≈ 400).
  for (const view of ['grid-toggle', 'split-toggle', 'advanced-toggle'] as const) {
    await mainWindow.getByTestId(view).click()
    await delay(400)
    await solo(mainWindow, true)
    await delay(500)

    const st = await soloState(mainWindow)
    // The expanded tile starts at the top of the content band (just under the
    // app chrome), never pushed down by a table pane.
    expect(st.tileTop, `${view}: solo tile top`).toBeLessThan(120)
    // …and reaches most of the way down the window (full-area, not a sub-pane).
    expect(st.tileHeight, `${view}: solo tile height`).toBeGreaterThan(viewportH * 0.6)
    // The address bar is present and reflects the cell's URL (#2).
    expect(st.hasUrlBar, `${view}: URL bar present`).toBe(true)
    expect(st.urlBarValue, `${view}: URL bar value`).toContain('?solo')
    // While soloing, the table pane + split divider are hidden (they'd occlude it).
    expect(st.tablePanelPresent, `${view}: table pane hidden`).toBe(false)
    expect(st.splitDividerPresent, `${view}: split divider hidden`).toBe(false)

    await solo(mainWindow, false)
    await delay(300)
  }

  // The URL bar actually navigates the expanded cell (its whole point). Solo in
  // grid view, retype the address, press Enter → the cell loads the new URL.
  await mainWindow.getByTestId('grid-toggle').click()
  await delay(300)
  await solo(mainWindow, true)
  await delay(400)
  const input = mainWindow.locator('.solo-urlbar__input')
  await input.click()
  await input.fill(`${ipEcho.url}?navigated`)
  await input.press('Enter')
  // The cell WebContentsView navigates to the new URL (asserted over CDP).
  const navigated = await cells.waitForCell('?navigated')
  expect(navigated.url()).toContain('?navigated')
})
