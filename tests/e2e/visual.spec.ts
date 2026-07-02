/**
 * Visual-regression BASELINE (Playwright toHaveScreenshot). Captures deterministic
 * snapshots of Panoptly's key states in both themes at a fixed 1600×1000 viewport,
 * reusing the capture-state list + offline mock data (IP-echo stub, content server).
 * This is a BASELINE, not a findings pass — its value is catching unintended visual
 * changes on later edits.
 *
 * Live-cell BODY regions are native WebContentsViews (blank under a renderer
 * screenshot); they're MASKED in full-page live states so they never cause noise,
 * and per-cell chrome is captured separately via a clipped chrome-strip shot with a
 * deterministically-injected "verified" badge.
 *
 * Generate / update baselines intentionally:  npm run test:visual:update
 * Verify against baselines:                    npm run test:visual
 * (See CLAUDE.md › Visual regression.)
 */
import { test, expect } from '@playwright/test'
import { launchA11y, type Harness, type Theme } from './a11y-helpers'

const THEMES: Theme[] = ['dark', 'light']

// ── drivers ──────────────────────────────────────────────────────────────────
const setGrid = (h: Harness, r: number, c: number): Promise<void> =>
  h.win.evaluate(([rr, cc]) => window.panoptly.grid.setSize(rr, cc), [r, c] as const)

async function setAdvanced(h: Harness, open: boolean): Promise<void> {
  const table = h.win.locator('[data-testid="table-view"]')
  const isOpen = await table.isVisible().catch(() => false)
  if (isOpen !== open) {
    // View bar Grid|Table segmented control: Table opens the per-cell panel,
    // Grid closes it. (Re-clicking the active segment is a no-op, so each
    // direction targets its own segment.)
    await h.win.getByTestId('toolbar').getByTestId(open ? 'advanced-toggle' : 'grid-toggle').click().catch(() => {})
    if (open) await table.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    else await table.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  }
  await h.win.waitForTimeout(150)
}

// Park the synthetic pointer over the app title (2,2) — non-interactive, so no
// hover ring / tooltip leaks in. Does NOT blur (blurring an open popover/dialog
// would stop Escape from closing it), so use this for overlay states.
async function parkMouse(h: Harness): Promise<void> {
  await h.win.mouse.move(2, 2)
  await h.win.waitForTimeout(150)
}

async function neutralize(h: Harness): Promise<void> {
  await h.win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await parkMouse(h)
}

// The toolbar shows live "CPU x% · RAM yMB" (a 2s push) — non-deterministic. Mark
// the leaf element and display:none it; React keeps updating its (hidden) text but
// leaves our data-attr + the style rule intact, so the toolbar layout is stable.
async function hideStats(h: Harness): Promise<void> {
  await h.win.evaluate(() => {
    const el = Array.from(document.querySelectorAll('*')).find(
      (e) => e.children.length === 0 && /CPU [\d.]+% · RAM \d+MB/.test((e.textContent || '').trim()),
    )
    if (el) el.setAttribute('data-novisual', '')
  })
  await h.win.addStyleTag({ content: '[data-novisual]{display:none!important}' })
}

async function launchCells(h: Harness, n: number): Promise<void> {
  const items = Array.from({ length: n }, (_, i) => ({ slotIndex: i, proxyLine: '', url: `${h.content.url}cell${i}` }))
  await h.win.evaluate((its) => window.panoptly.launchBatch({ items: its, concurrency: 6, delayMs: 0 }), items)
  await h.win
    .waitForFunction(async (want) => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length >= want, n, { timeout: 30000 })
    .catch(() => {})
  await h.win.waitForTimeout(600)
}

// Inject a deterministic "verified" badge (fixed IP/geo) — the exact IPC the
// production verifier emits — so the chrome strip reads identically run-to-run.
const pushVerified = (h: Harness, slot: number): Promise<void> =>
  h.app.evaluate(({ BrowserWindow }, s) => {
    BrowserWindow.getAllWindows()[0].webContents.send('cell:proxy-verified', { slotIndex: s, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
  }, slot)

// ── onboarding (unseeded, both themes) ───────────────────────────────────────
test('visual: onboarding', async () => {
  test.setTimeout(120_000)
  for (const theme of THEMES) {
    const h = await launchA11y({ seedOnboarding: false, theme })
    try {
      // First launch auto-opens the Welcome starter once (ONB-01) — an in-grid
      // hint was considered and rejected (grid space is scarce; it would need a
      // Table twin and double up in Split). Afterwards it's summonable from the
      // workspace menu's "New session".
      await h.win.getByRole('dialog').waitFor({ state: 'visible', timeout: 10000 })
      await h.win.getByText('Welcome to Panoptly').waitFor({ timeout: 5000 }).catch(() => {})
      await hideStats(h)
      await neutralize(h)
      await expect(h.win).toHaveScreenshot(`onboarding-${theme}.png`)
    } finally {
      await h.close()
    }
  }
})

// ── seeded states (per theme) ────────────────────────────────────────────────
for (const theme of THEMES) {
  test(`visual: seeded states (${theme})`, async () => {
    test.setTimeout(240_000)
    const h = await launchA11y({ seedOnboarding: true, theme })
    const win = h.win
    const liveTiles = win.locator('[data-testid="cell-tile"][data-live="true"]')
    try {
      await hideStats(h)

      // empty grid (advanced collapsed)
      await setAdvanced(h, false)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`empty-grid-${theme}.png`)

      // config / advanced panel open (empty)
      await setAdvanced(h, true)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`config-panel-${theme}.png`)

      // Import sheet ("Launch from list") — the Launch button opens it. Seed a
      // couple of lines so the parsed preview table + fit summary render.
      await setAdvanced(h, false)
      await win.getByTestId('toolbar').getByRole('button', { name: 'Launch from list' }).click()
      await win.getByRole('dialog').waitFor({ state: 'visible', timeout: 5000 })
      // v2 sheet: three line-numbered paste columns (Labels · Proxies · URLs).
      await win.getByRole('textbox', { name: 'Labels' }).fill('persona-ny-01\npersona-fra-01')
      await win.getByRole('textbox', { name: 'Proxies' }).fill('socks5://user:pass@res-us.gateway.io:7001\nhttp://dc-eu.gateway.io:8080')
      await win.getByRole('textbox', { name: 'URLs' }).fill('https://marketplace.example/seller')
      await win.waitForTimeout(300)
      await parkMouse(h)
      await expect(win).toHaveScreenshot(`import-sheet-${theme}.png`)
      await win.keyboard.press('Escape')
      await win.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {})
      await win.waitForTimeout(150)

      // Settings dialog (General) — opened via the toolbar gear (Settings moved
      // out of the now-removed Edit menu into File; the gear is the direct path).
      await win.getByTestId('toolbar').getByRole('button', { name: 'Settings' }).click()
      await win.getByRole('dialog').waitFor({ state: 'visible', timeout: 5000 })
      await win.waitForTimeout(300)
      await parkMouse(h)
      await expect(win).toHaveScreenshot(`settings-dialog-${theme}.png`)
      await win.keyboard.press('Escape')
      await win.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {})
      await win.waitForTimeout(150)

      // Help / user guide overlay (F1) — opened via the brand/app menu's Help
      // item (the guide isn't a standalone view-bar button; see ViewBar.tsx).
      await win.getByRole('button', { name: /workspace and application menu/i }).click()
      await win.getByRole('menuitem', { name: 'Help' }).click()
      await win.getByRole('dialog').waitFor({ state: 'visible', timeout: 5000 })
      await win.waitForTimeout(300)
      await parkMouse(h)
      await expect(win).toHaveScreenshot(`help-overlay-${theme}.png`)
      await win.keyboard.press('Escape')
      await win.getByRole('dialog').waitFor({ state: 'detached', timeout: 3000 }).catch(() => {})
      await win.waitForTimeout(150)

      // Slot table at 5×6 (empty, dense)
      await setGrid(h, 5, 6)
      await win.waitForTimeout(300)
      await setAdvanced(h, true)
      await win.locator('[data-testid="table-view"]').waitFor({ state: 'visible', timeout: 5000 })
      await neutralize(h)
      await expect(win).toHaveScreenshot(`table-5x6-${theme}.png`)

      // Split view — table pane over the grid, divided by the draggable bar.
      // Captured on the EMPTY 5×6 grid so the table's CPU/RAM/latency columns have
      // no live (non-deterministic) values; this baseline validates the split
      // LAYOUT (3-way view bar, divider, both panes), not live data.
      await win.getByTestId('toolbar').getByTestId('split-toggle').click()
      await win.locator('[data-testid="table-view"]').waitFor({ state: 'visible', timeout: 5000 })
      await win.locator('[role="separator"][aria-label="Resize the table and grid panes"]').waitFor({ state: 'visible', timeout: 5000 })
      await win.waitForTimeout(300)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`split-view-${theme}.png`)

      // Live grid 3×4 (cell bodies masked)
      await setAdvanced(h, false)
      await setGrid(h, 3, 4)
      await win.waitForTimeout(300)
      await launchCells(h, 12)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`live-grid-${theme}.png`, { mask: [liveTiles] })

      // Select mode — the bulk-action bar docks below the grid and the native
      // cells are pushed up by the bottom inset. Quick-pick "Live" selects all 12.
      await win.getByTestId('toolbar').getByRole('button', { name: 'Select', exact: true }).click()
      await win.getByRole('button', { name: 'Live', exact: true }).click()
      await win.waitForTimeout(300)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`select-mode-${theme}.png`, { mask: [liveTiles] })
      await win.getByRole('button', { name: 'Done', exact: true }).click()
      await win.waitForTimeout(300)

      // Cell chrome strip (verified badge), clipped to exclude the native body
      await pushVerified(h, 0)
      await win.waitForTimeout(300)
      await neutralize(h)
      const bb = await win.locator('[data-testid="cell-tile"][data-slot="0"]').boundingBox()
      if (bb) {
        await expect(win).toHaveScreenshot(`cell-chrome-${theme}.png`, {
          clip: { x: Math.max(0, Math.round(bb.x)), y: Math.max(0, Math.round(bb.y)), width: Math.round(bb.width), height: 46 },
          // The URL input carries the content server's random port — mask it.
          mask: [win.locator('[data-testid="cell-tile"][data-slot="0"] input')],
        })
      }

      // Parked cells in the rail — bulk-Park a subset of the live cells (grid
      // sizing no longer parks overflow on a shrink; it re-pages instead, so
      // parking now has to go through the real Select + Park action).
      await win.getByTestId('toolbar').getByRole('button', { name: 'Select', exact: true }).click()
      for (let i = 0; i < 8; i++) {
        await win.locator(`[data-testid="cell-tile"][data-slot="${i}"]`).click()
      }
      await win.getByRole('toolbar', { name: 'Bulk actions' }).getByRole('button', { name: 'Park', exact: true }).click()
      await win
        .getByTestId('workspace-rail')
        .getByText(/Parked · [1-9]/)
        .waitFor({ state: 'visible', timeout: 6000 })
        .catch(() => {})
      await win.waitForTimeout(300)
      await neutralize(h)
      await expect(win).toHaveScreenshot(`parked-tray-${theme}.png`, { mask: [liveTiles] })
    } finally {
      await h.close()
    }
  })
}
