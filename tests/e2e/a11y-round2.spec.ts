/**
 * Round-2 accessibility regression + new-surface checks.
 *
 * Complements the broad axe sweep in `a11y.spec.ts` (which writes the measured
 * report) with *assertions* that pin the Round-1 fixes in place and document the
 * two NEW violations Round 2 surfaced. Measurement only — no app-code changes.
 *
 * Two of the tests are deliberate `test.fail()` markers: they assert the CORRECT
 * end state for a known, unfixed Round-2 finding, so they auto-flag (unexpected
 * pass) the moment the fix lands — the same convention the repo uses for the
 * auto-restore discrepancy. Details in qa/round2/a11y-findings.md.
 *
 * Run: npx playwright test a11y-round2
 */
import { test, expect } from '@playwright/test'
import { launchA11y, runAxe, type Harness } from './a11y-helpers'

const setGrid = (h: Harness, r: number, c: number): Promise<void> =>
  h.win.evaluate(([rr, cc]) => window.panoptly.grid.setSize(rr, cc), [r, c] as const)

async function openAdvanced(h: Harness): Promise<void> {
  const table = h.win.getByTestId('table-view')
  if (!(await table.isVisible().catch(() => false))) {
    await h.win.getByTestId('advanced-toggle').click().catch(() => {})
    await table.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
  }
}

async function launchCells(h: Harness, n: number): Promise<void> {
  const items = Array.from({ length: n }, (_, i) => ({ slotIndex: i, proxyLine: '', url: `${h.content.url}cell${i}` }))
  await h.win.evaluate((its) => window.panoptly.launchBatch({ items: its, concurrency: 6, delayMs: 0 }), items)
  await h.win
    .waitForFunction(async (want) => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length >= want, n, { timeout: 30000 })
    .catch(() => {})
  await h.win.waitForTimeout(400)
}

// ── 1) Round-1 fixes held ────────────────────────────────────────────────────
// #1 (form labels) + #10 (status-dot role) were the only axe-flagged Round-1
// fixes. Re-run axe over the two hotspot states and assert those rules are gone.
test('Round-1 fixes held: no `label` (#1) or `aria-prohibited-attr` (#10) violations', async () => {
  test.setTimeout(120_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    await setGrid(h, 3, 4)
    await h.win.waitForTimeout(300)
    await launchCells(h, 12)
    await openAdvanced(h)
    await h.win.getByTestId('table-view').waitFor({ state: 'visible', timeout: 5000 })
    const ids = (await runAxe(h.win)).map((v) => v.id)
    expect(ids, 'launch-bar/table form controls must keep accessible names (#1)').not.toContain('label')
    expect(ids, 'status indicators must keep a valid role, not bare aria-label (#10)').not.toContain('aria-prohibited-attr')
  } finally {
    await h.close()
  }
})

// #40 — table column resize is keyboard-operable: a focusable role="separator".
test('Round-1 fix held: table column resize handle is a keyboard-reachable separator (#40)', async () => {
  test.setTimeout(120_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    await setGrid(h, 2, 3)
    await h.win.waitForTimeout(300)
    await launchCells(h, 2) // the redesigned table renders its header (with the
    // column resizers) only when it has rows, so launch a couple of cells first.
    await openAdvanced(h)
    const sep = h.win.locator('[role="separator"][aria-label*="Resize"][aria-label*="column"]').first()
    await expect(sep).toHaveCount(1)
    await sep.focus()
    await expect(sep).toBeFocused()
  } finally {
    await h.close()
  }
})

// ── 2) NEW Round-2 violations (documented; flag-on-fix) ──────────────────────
// FIXED (#A1, Round-2 C1): the #40 column-resize separators shipped
// role="separator" + tabindex but omitted the REQUIRED aria-valuenow (the
// config-panel divider in App.tsx got it right; the table columns did not).
// Resolved by adding aria-valuenow/min/max + aria-valuetext (folds in E7), so
// this is now a normal passing assertion (was a flag-on-fix test.fail).
test('NEW (#A1): table resize separators must expose aria-valuenow', async () => {
  test.setTimeout(120_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    await setGrid(h, 2, 3)
    await h.win.waitForTimeout(300)
    await launchCells(h, 2) // the redesigned table renders its header (with the
    // column resizers) only when it has rows, so launch a couple of cells first.
    await openAdvanced(h)
    const sep = h.win.locator('[role="separator"][aria-label*="Resize"][aria-label*="column"]').first()
    await expect(sep).toHaveCount(1)
    // ARIA: a focusable separator (window splitter) REQUIRES aria-valuenow.
    await expect(sep).toHaveAttribute('aria-valuenow', /\d/)
    // E7: it should also announce the width to SR users, not just satisfy axe.
    await expect(sep).toHaveAttribute('aria-valuetext', /column,\s*\d+%/)
  } finally {
    await h.close()
  }
})

// N15 (FIXED) — the per-cell chrome status dot dropped its tabIndex={0}, so it's
// no longer a non-actionable tab stop on every live cell (the same tedium #30
// cleared in the table). Now a normal passing assertion (was a flag-on-fix test.fail).
test('#E-tabstop (N15): cell-chrome status dot is not a tab stop', async () => {
  test.setTimeout(120_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    await setGrid(h, 2, 3)
    await h.win.waitForTimeout(300)
    await launchCells(h, 6)
    const dot = h.win.locator('[role="img"][data-status]').first()
    await expect(dot).toHaveCount(1)
    // A status indicator should be exposed to AT without taking a Tab stop.
    await expect(dot).not.toHaveAttribute('tabindex', '0')
  } finally {
    await h.close()
  }
})

// ── 3) New surface: Help dialog (F1/menu) — NOT covered by the a11y.spec sweep ─
// M18 (FIXED) — the Help dialog's long scrollable content region got tabIndex=0 +
// a name, so a keyboard-only user can scroll it (WCAG 2.1.1). Now a normal passing
// assertion (was a flag-on-fix test.fail).
test('#A4 (M18): Help dialog scrollable region is keyboard-accessible', async () => {
  test.setTimeout(120_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    // The "?" Help button opens the Help dialog directly (no intermediate menu).
    await h.win.getByRole('button', { name: 'Help' }).click()
    const dialog = h.win.getByRole('dialog')
    await dialog.waitFor({ state: 'visible', timeout: 5000 })
    await h.win.waitForTimeout(200)
    const serious = (await runAxe(h.win, '[role="dialog"]')).filter((v) => v.impact === 'critical' || v.impact === 'serious')
    expect(serious, `Help dialog critical/serious axe violations: ${serious.map((v) => v.id).join(', ')}`).toEqual([])
  } finally {
    await h.close()
  }
})
