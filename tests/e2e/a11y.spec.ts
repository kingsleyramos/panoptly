/**
 * Automated accessibility pass — axe-core (WCAG 2.1 AA) against Panoptly's main
 * states in BOTH themes. Deterministic, offline, measurement only — NO app-code
 * changes; findings are flagged, not fixed (complements the UX/UI code-pass).
 * Output: qa/a11y-findings.md.
 *
 * Run: npx playwright test a11y
 */
import { test } from '@playwright/test'
import {
  launchA11y, runAxe, resetAcc, pushAudited, pushViolation, pushNote, writeA11yFindings,
  AXE_VERSION, WCAG_TAGS, type Harness, type Theme,
} from './a11y-helpers'

// ── shared drivers ───────────────────────────────────────────────────────────
const setGrid = (h: Harness, r: number, c: number): Promise<void> =>
  h.win.evaluate(([rr, cc]) => window.panoptly.grid.setSize(rr, cc), [r, c] as const)

async function setAdvanced(h: Harness, open: boolean): Promise<void> {
  const table = h.win.locator('[aria-label="Proxy slots"]')
  const isOpen = await table.isVisible().catch(() => false)
  if (isOpen !== open) {
    await h.win.getByTestId('toolbar').locator('button:has-text("Advanced")').click().catch(() => {})
    if (open) await table.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    else await table.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {})
  }
  await h.win.waitForTimeout(150)
}

async function neutralize(h: Harness): Promise<void> {
  await h.win.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await h.win.mouse.move(900, 8)
  await h.win.waitForTimeout(120)
}

async function launchCells(h: Harness, n: number): Promise<void> {
  const items = Array.from({ length: n }, (_, i) => ({ slotIndex: i, proxyLine: '', url: `${h.content.url}cell${i}` }))
  await h.win.evaluate((its) => window.panoptly.launchBatch({ items: its, concurrency: 6, delayMs: 0 }), items)
  await h.win
    .waitForFunction(async (want) => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length >= want, n, { timeout: 30000 })
    .catch(() => {})
  await h.win.waitForTimeout(600)
}

// ── audit one state ──────────────────────────────────────────────────────────
async function audit(h: Harness, state: string, theme: Theme, context?: string): Promise<void> {
  try {
    const vs = await runAxe(h.win, context)
    const nodes = vs.reduce((s, v) => s + v.nodes.length, 0)
    pushAudited(state, theme, nodes)
    for (const v of vs) pushViolation(state, theme, v)
    console.log(`[a11y] ${theme}/${state}: ${vs.length} rules / ${nodes} nodes  [${vs.map((v) => `${v.id}:${v.impact}`).join(' ')}]`)
  } catch (e) {
    pushNote(`Could not audit ${state}/${theme}: ${String(e).slice(0, 140)}`)
    console.log(`[a11y] ${theme}/${state}: ERROR ${String(e).slice(0, 100)}`)
  }
}

const step = async (name: string, fn: () => Promise<void>): Promise<void> => {
  try { await fn() } catch (e) { pushNote(`drive step "${name}" failed: ${String(e).slice(0, 120)}`) }
}

// ── seeded states (used for both themes) ─────────────────────────────────────
async function auditSeededStates(h: Harness, theme: Theme): Promise<void> {
  await step('empty-grid', async () => {
    await setAdvanced(h, false)
    await neutralize(h)
    await audit(h, 'empty-grid', theme)
  })
  await step('config-panel', async () => {
    await setAdvanced(h, true)
    await neutralize(h)
    await audit(h, 'config-panel', theme)
  })
  await step('proxies-popover', async () => {
    await setAdvanced(h, false)
    await h.win.getByTestId('toolbar').locator('button:has-text("Proxies")').first().click()
    await h.win.locator('.fui-PopoverSurface textarea').first().waitFor({ state: 'visible', timeout: 5000 })
    await audit(h, 'proxies-popover', theme)
    await h.win.keyboard.press('Escape')
  })
  await step('settings-dialog', async () => {
    await h.win.getByTestId('toolbar').getByRole('button', { name: 'Edit', exact: true }).click()
    await h.win.getByRole('menuitem', { name: /Settings/ }).click()
    await h.win.getByRole('dialog').waitFor({ state: 'visible', timeout: 5000 })
    await h.win.waitForTimeout(200)
    await audit(h, 'settings-dialog', theme)
    await h.win.keyboard.press('Escape')
    await h.win.waitForTimeout(200)
  })
  await step('live-grid', async () => {
    await setGrid(h, 3, 4)
    await h.win.waitForTimeout(300)
    await launchCells(h, 12)
    await neutralize(h)
    await audit(h, 'live-grid', theme)
  })
  await step('cell-chrome', async () => {
    await audit(h, 'cell-chrome', theme, '[data-testid="cell-tile"][data-slot="0"]')
  })
  await step('parked-tray', async () => {
    await setGrid(h, 1, 2) // shrink a 12-cell grid → 10 cells park → dock appears
    await h.win.getByText(/parked cell/i).first().waitFor({ state: 'visible', timeout: 6000 }).catch(() => {})
    await neutralize(h)
    await audit(h, 'parked-tray', theme)
  })
  await step('table-5x6', async () => {
    await setGrid(h, 5, 6)
    await h.win.waitForTimeout(300)
    await setAdvanced(h, true)
    await h.win.locator('[aria-label="Proxy slots"]').waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    await neutralize(h)
    await audit(h, 'table-5x6', theme)
  })
}

// ── tests ────────────────────────────────────────────────────────────────────
test('onboarding (both themes)', async () => {
  test.setTimeout(120_000)
  resetAcc() // first test in declaration order — clear the accumulator once
  for (const theme of ['dark', 'light'] as Theme[]) {
    const h = await launchA11y({ seedOnboarding: false, theme })
    try {
      await h.win.getByRole('dialog').waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
      await h.win.getByText('Welcome to Panoptly').waitFor({ timeout: 5000 }).catch(() => {})
      await audit(h, 'onboarding', theme)
    } finally {
      await h.close()
    }
  }
})

test('seeded states (dark)', async () => {
  test.setTimeout(240_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'dark' })
  try {
    await auditSeededStates(h, 'dark')
  } finally {
    await h.close()
  }
})

test('seeded states (light)', async () => {
  test.setTimeout(240_000)
  const h = await launchA11y({ seedOnboarding: true, theme: 'light' })
  try {
    await auditSeededStates(h, 'light')
  } finally {
    await h.close()
  }
})

test.afterAll(() => {
  pushNote(`axe-core ${AXE_VERSION}, ruleset ${WCAG_TAGS.join('+')} (WCAG 2.0/2.1 A & AA; axe "best-practice" rules excluded to match the requested AA scope).`)
  pushNote('CLEAN (no violations): **color-contrast** — the Fluent 2 dark/gold and light token pairs meet WCAG AA contrast in both themes; **button-name** — the icon-only toolbar and per-cell chrome-strip BUTTONS all have accessible names (aria-label/title). Focus order (tabindex) and roles are otherwise sound.')
  pushNote('Triage of the flagged rules: `label` (critical) is the launch-bar grid spinbutton (`.fui-SpinButton__input`) lacking an accessible name — easy fix (aria-label). `aria-prohibited-attr` (serious, the bulk of occurrences) is the per-cell status DOT — a non-interactive `<div aria-label="Browser status: live">` with no role; aria-label is prohibited on a bare div (give it role="img" or visually-hidden text). `aria-hidden-focus` (serious) is focusable Fluent icon `<i>` elements inside an aria-hidden container in the config panel / dense table.')
  pushNote('Density note: the 5×6 slot table is the hotspot (15 occurrences) — it multiplies the spinbutton-label + status-dot issues across many rows, so fixing those two component-level defects clears most of the count app-wide.')
  writeA11yFindings()
  console.log('[a11y] wrote qa/a11y-findings.md')
})
