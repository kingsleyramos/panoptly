/**
 * UX-review screenshot capture (not an assertion suite).
 *
 * Reuses the E2E harness — the offline `servers.ts` doubles (IP-echo stub +
 * tagging proxy + content server), the documented Electron launch quirks
 * (ELECTRON_RUN_AS_NODE strip, dist/electron.exe, PANOPTLY_USER_DATA isolation)
 * and the CDP cell connection — to drive the app through every notable UI state
 * and save a high-resolution PNG of each to `qa/ux-screens/`, plus a manifest.
 *
 * Reconciled to the post-redesign (Stage 8/9) UI: the old Fluent config table
 * (`[aria-label="Proxy slots"]`), the launch-bar Proxies/Grid popovers, the
 * File/View/Edit menu bar, the auto-opening StarterDialog and the "Close All"
 * confirmation are gone. The app is now a flat toolbar (workspace brand menu +
 * Verify/Reload/Mute-all + emulation/mirror pills + Settings + theme) over a
 * view bar with a 3-way Grid/Split/Table segmented control, a left WorkspaceRail
 * (proxy pools + parked tray) and a right Inspector. Setup launches go through
 * the `launchBatch` / `grid.setSize` IPC; per-cell edits live in the Table view.
 *
 * Determinism: the IP-echo stub returns a fixed payload (203.0.113.7 · San
 * Francisco) so every "verified" badge reads identically run-to-run. The two
 * proxy-failure states (auth / timeout) are produced by pushing a deterministic
 * `cell:proxy-verified` payload from main — the exact IPC the production verifier
 * emits — so the renderer's badge/table/chrome render through the same path
 * without depending on a non-loopback interface or waiting out the 12s timeout.
 *
 * Capture scope: native cell content (the web pages inside live
 * WebContentsViews) is composited by the OS above the renderer and is NOT
 * captured by a renderer screenshot — so live-cell BODIES read blank here. That
 * is intended: the UX under review is Panoptly's own chrome (toolbar, view bar,
 * table, rail, inspector, dialogs, per-cell chrome strip, status dots, badges,
 * rings), all renderer DOM, which captures faithfully.
 *
 * Run:  npx playwright test ux-screens
 */
import { test, expect, _electron, chromium } from '@playwright/test'
import type { ElectronApplication, Page, Browser, Locator } from '@playwright/test'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startIpEchoStub, startTaggingProxy, startContentServer } from './servers'
import type { IpEchoStub, TaggingProxy, ContentServer } from './servers'

const ROOT = process.cwd()
const OUT = path.resolve(ROOT, 'qa', 'ux-screens')
const CDP_PORT = 9333 // distinct from the shared fixture's 9222 to avoid collisions
const WIN_W = 1600
const WIN_H = 1000

mkdirSync(OUT, { recursive: true })

// ── Manifest accumulation ────────────────────────────────────────────────────
type Group = 'onboarding' | 'happy-path' | 'failure-edge' | 'hover-focus' | 'theme' | 'close-up'
interface ShotMeta {
  state: string
  file: string
  group: Group
  clickPath: string
  clicks: number
  reachedBy: string
  note?: string
}
const manifest: ShotMeta[] = []

async function shot(page: Page, meta: ShotMeta): Promise<void> {
  await page.screenshot({ path: path.join(OUT, meta.file), scale: 'device' })
  manifest.push(meta)
}

type Clip = { x: number; y: number; width: number; height: number }
async function crop(page: Page, target: Locator | Clip, meta: ShotMeta): Promise<void> {
  if ('screenshot' in target) await target.screenshot({ path: path.join(OUT, meta.file), scale: 'device' })
  else await page.screenshot({ path: path.join(OUT, meta.file), clip: target, scale: 'device' })
  manifest.push(meta)
}

/** Tight clip around a slot's chrome strip (top ~46px of the tile). */
async function chromeClipFor(win: Page, slot: number): Promise<Clip | null> {
  const b = await win.locator(`[data-testid="cell-tile"][data-slot="${slot}"]`).boundingBox()
  return b ? { x: Math.max(0, b.x), y: Math.max(0, b.y), width: b.width, height: 46 } : null
}

// ── Launch (replicates the shared fixture, parameterised by onboarding seed) ──
function electronBinary(): string {
  const dist = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe')
  if (existsSync(dist)) return dist
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  return require('electron') as unknown as string
}

interface Harness {
  app: ElectronApplication
  win: Page
  cdp: Browser
  ipEcho: IpEchoStub
  content: ContentServer
  close: () => Promise<void>
}

async function awaitReady(win: Page): Promise<void> {
  await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
  await win.waitForFunction(() => !document.getElementById('app-splash'), null, { timeout: 12000 })
  await win.getByTestId('toolbar').waitFor({ state: 'visible' })
  await win.addStyleTag({
    content: '*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}',
  })
}

async function launch(opts: { seedOnboarding: boolean }): Promise<Harness> {
  const ipEcho = await startIpEchoStub()
  const content = await startContentServer()
  const userDataDir = mkdtempSync(path.join(tmpdir(), 'panoptly-ux-'))
  writeFileSync(
    path.join(userDataDir, 'settings.json'),
    JSON.stringify(
      opts.seedOnboarding
        ? { onboardingSeen: true, restoreOnStartup: false }
        : { restoreOnStartup: false },
    ),
    'utf-8',
  )

  const env = { ...process.env } as Record<string, string>
  delete env.ELECTRON_RUN_AS_NODE
  env.PANOPTLY_USER_DATA = userDataDir

  const app = await _electron.launch({
    executablePath: electronBinary(),
    cwd: ROOT,
    args: ['.', `--remote-debugging-port=${CDP_PORT}`, '--remote-allow-origins=*'],
    env,
  })

  const win = await app.firstWindow()
  await win.waitForFunction(() => Boolean((window as Window & { panoptly?: unknown }).panoptly))
  await win.evaluate(
    (url) =>
      (window as unknown as { panoptly: { settings: { setIpEchoUrl(u: string): Promise<void> } } })
        .panoptly.settings.setIpEchoUrl(url),
    ipEcho.url,
  )
  await app.evaluate(
    ({ BrowserWindow }, [w, h]) => {
      const win0 = BrowserWindow.getAllWindows()[0]
      win0.setContentSize(w as number, h as number)
      win0.center()
    },
    [WIN_W, WIN_H],
  )
  await awaitReady(win)

  const cdp = await chromium.connectOverCDP(`http://127.0.0.1:${CDP_PORT}`)

  return {
    app,
    win,
    cdp,
    ipEcho,
    content,
    async close() {
      await cdp.close().catch(() => {})
      await app.close().catch(() => {})
      await ipEcho.close().catch(() => {})
      await content.close().catch(() => {})
      rmSync(userDataDir, { recursive: true, force: true })
    },
  }
}

// ── Renderer/main helpers (the renderer's own bridge, over IPC) ───────────────
const setGrid = (w: Page, r: number, c: number): Promise<void> =>
  w.evaluate(([rr, cc]) => window.panoptly.grid.setSize(rr, cc), [r, c] as const)

const launchBatch = (w: Page, items: { slotIndex: number; proxyLine: string; url: string }[]): Promise<void> =>
  w.evaluate((its) => window.panoptly.launchBatch({ items: its, concurrency: 6, delayMs: 0 }), items)

const liveCount = (w: Page): Promise<number> =>
  w.evaluate(async () => (await window.panoptly.getGridState()).cells.filter((c) => c.state === 'live').length)

const verifiedCount = (w: Page): Promise<number> =>
  w.evaluate(() => (window as unknown as { __uxVerified?: Set<number> }).__uxVerified?.size ?? 0)

const installVerifySink = (w: Page): Promise<void> =>
  w.evaluate(() => {
    const set = new Set<number>()
    ;(window as unknown as { __uxVerified: Set<number> }).__uxVerified = set
    window.panoptly.on.cellProxyVerified((d) => {
      if (!d.dead) set.add(d.slotIndex)
    })
  })

const pushVerified = (
  app: ElectronApplication,
  payload: { slotIndex: number; ip: string; geo: string; dead: boolean; errorType?: string; errorDetail?: string },
): Promise<void> =>
  app.evaluate(({ BrowserWindow }, p) => {
    BrowserWindow.getAllWindows()[0].webContents.send('cell:proxy-verified', p)
  }, payload)

const injectAuthFail = (app: ElectronApplication, slot: number): Promise<void> =>
  pushVerified(app, { slotIndex: slot, ip: '', geo: '', dead: true, errorType: 'auth', errorDetail: 'HTTP 407' })
const injectTimeout = (app: ElectronApplication, slot: number): Promise<void> =>
  pushVerified(app, { slotIndex: slot, ip: '', geo: '', dead: true, errorType: 'timeout' })

const toolbar = (w: Page): Locator => w.getByTestId('toolbar')
const tableView = (w: Page): Locator => w.getByTestId('table-view')
const tableRows = (w: Page): Locator => w.locator('[data-testid="table-view"] tbody tr')

/** Switch the 3-way view segmented control (Grid / Split / Table). */
async function setView(w: Page, mode: 'grid' | 'split' | 'table'): Promise<void> {
  const testid = mode === 'grid' ? 'grid-toggle' : mode === 'split' ? 'split-toggle' : 'advanced-toggle'
  await toolbar(w).getByTestId(testid).click()
  if (mode === 'table' || mode === 'split') await tableView(w).waitFor({ state: 'visible' })
  await w.waitForTimeout(250)
}

/** The brand workspace menu (replaces the old File/View/Edit menu bar). */
const openWorkspaceMenu = (w: Page): Promise<void> =>
  toolbar(w).getByRole('button', { name: /Workspace and application menu/i }).click()

/** Park the synthetic pointer in a neutral spot AND blur the active element so a
 *  stray hover- or focus-driven tooltip / selection ring from a prior step
 *  doesn't leak into a full-window shot. */
const neutralize = async (w: Page): Promise<void> => {
  await w.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await w.mouse.move(900, 8)
  await w.waitForTimeout(200)
}

async function launchLive(h: Harness, proxy: TaggingProxy, slots: number[], paths: string[]): Promise<void> {
  await launchBatch(
    h.win,
    slots.map((s, i) => ({ slotIndex: s, proxyLine: proxy.hostPort, url: `${h.content.url}${paths[i] ?? `c${s}`}` })),
  )
  await expect.poll(() => liveCount(h.win), { timeout: 25000 }).toBeGreaterThanOrEqual(slots.length)
}

// ───────────────────────────────────────────────────────────────────────────
// 1) ONBOARDING — the StarterDialog (summoned from the workspace menu)
// ───────────────────────────────────────────────────────────────────────────
// The redesign does NOT auto-open a starter modal on fresh userData — it pins
// viewMode=grid + onboardingSeen and lands the user on the empty grid. The
// StarterDialog is now summonable from the workspace brand menu's "New session".
test('onboarding (starter dialog)', async () => {
  test.setTimeout(120000)
  const h = await launch({ seedOnboarding: false })
  try {
    // Fresh launch lands on the empty grid (no auto-modal).
    await neutralize(h.win)
    await shot(h.win, {
      state: 'Default state on first launch (empty grid, no auto-modal)',
      file: 'onboarding-02-default-collapsed.png',
      group: 'onboarding',
      clickPath: 'Launch app (genuine first run)',
      clicks: 0,
      reachedBy: 'Fresh userData lands on the empty grid (the redesign does NOT auto-open a starter modal). The first empty slot hints to use the Launch button.',
      note: 'The per-cell launch flow lives behind the toolbar Launch button (Import sheet) and the left WorkspaceRail.',
    })

    // Summon the StarterDialog from the workspace menu ▸ New session.
    await openWorkspaceMenu(h.win)
    await h.win.getByRole('menuitem', { name: /New session/i }).click()
    const starter = h.win.getByRole('dialog')
    await starter.waitFor({ state: 'visible' })
    await h.win.getByText('Welcome to Panoptly').waitFor()
    await h.win.waitForTimeout(300)
    await shot(h.win, {
      state: 'StarterDialog (Welcome to Panoptly)',
      file: 'onboarding-01-starter-dialog.png',
      group: 'onboarding',
      clickPath: 'Workspace menu ▸ New session',
      clicks: 2,
      reachedBy: 'Summoned from the workspace brand menu ("New session"). Four on-ramp cards: Same URL · all cells / Import list / Set up proxies first / Start blank.',
      note: 'No longer auto-opens on first launch; it is an explicit on-ramp.',
    })
    await crop(h.win, starter, {
      state: 'StarterDialog — on-ramp cards (close-up)',
      file: 'onboarding-01b-starter-cards-closeup.png',
      group: 'close-up',
      clickPath: 'Workspace menu ▸ New session',
      clicks: 2,
      reachedBy: 'The four on-ramp cards.',
    })

    await h.win.getByRole('button', { name: /Start blank/i }).click()
    await starter.waitFor({ state: 'detached' }).catch(() => {})
    await h.win.waitForTimeout(400)
  } finally {
    await h.close()
  }
})

// ───────────────────────────────────────────────────────────────────────────
// 2) HAPPY PATH + FAILURE/EDGE + HOVER (seeded, dark)
// ───────────────────────────────────────────────────────────────────────────
test('happy-path, failure and hover states (dark)', async () => {
  test.setTimeout(420000)
  const h = await launch({ seedOnboarding: true })
  const { win, app } = h
  try {
    await installVerifySink(win)
    const ok = await startTaggingProxy('ok')

    // Seeded boot lands on the Grid view (the redesign default).
    await neutralize(win)
    await shot(win, {
      state: 'Empty grid (default view)',
      file: 'happy-02-empty-grid.png',
      group: 'happy-path',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'Default view for a returning user. The first empty slot shows an onboarding hint pointing at the toolbar Launch button.',
    })
    await crop(win, win.locator('[data-testid="cell-tile"][data-slot="0"]'), {
      state: 'Empty cell tile — onboarding hint (close-up)',
      file: 'happy-02b-empty-cell-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'First empty slot.',
    })

    // -- Table (Advanced) view — the per-cell roster (replaces the old config table) --
    await setView(win, 'table')
    await neutralize(win)
    await shot(win, {
      state: 'Table view — per-cell roster (replaces the old config table)',
      file: 'happy-01-config-panel-open.png',
      group: 'happy-path',
      clickPath: 'Launch app → view bar ▸ Table',
      clicks: 1,
      reachedBy: 'The 3-way view segmented control (Grid / Split / Table). Table is the dense per-cell roster with click-to-edit Label / Proxy / URL cells.',
    })
    await crop(win, { x: 0, y: 0, width: WIN_W, height: 96 }, {
      state: 'Toolbar + view bar (close-up)',
      file: 'happy-01b-config-toolbar-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'The flat toolbar (row 1: workspace menu · Launch · Verify/Reload/Mute-all · search · emulation · mirror · settings · theme) over the view bar (row 2).',
    })
    await setView(win, 'grid')

    // -- Launch from list (Import sheet) — the new proxies+URLs entry point --
    await win.getByTestId('launch-button').click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.getByText('Launch from list').waitFor()
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'Launch from list (Import sheet)',
      file: 'happy-03-proxies-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "Launch" in the toolbar',
      clicks: 1,
      reachedBy: 'Primary "Launch" button. Three line-numbered paste columns (Labels · Proxies · URLs) + grid policy + a preview/verify table. Replaces the old launch-bar Proxies popover.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Grid layout & presets popover (view-bar "Custom…") --
    await win.getByRole('button', { name: /Custom grid size/i }).click()
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'Grid layout & presets popover',
      file: 'happy-04-grid-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → view bar ▸ "Custom…" (Grid presets)',
      clicks: 1,
      reachedBy: 'The view-bar grid presets (1×1 / 2×2 / 3×3 / 6×4) + a "Custom…" popover with rows/cols spinners.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Settings dialog (single scrollable column, no tabs) --
    await toolbar(win).getByRole('button', { name: 'Settings' }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.getByText('Settings', { exact: true }).first().waitFor()
    await win.waitForTimeout(250)
    await shot(win, {
      state: 'Settings dialog',
      file: 'happy-05-settings-general.png',
      group: 'happy-path',
      clickPath: 'Launch app → click the gear (Settings) in the toolbar',
      clicks: 1,
      reachedBy: 'Toolbar gear button (also Ctrl+,). A single scrollable column of sections: Defaults / Launch / Privacy / Crash recovery / Memory governor / Verification endpoint.',
      note: 'Settings is no longer tabbed — it is one scrolling dialog.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Workspace brand menu (replaces the File/View/Edit menu bar) --
    await openWorkspaceMenu(win)
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Workspace menu open',
      file: 'happy-07-file-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click the workspace name (brand menu)',
      clicks: 1,
      reachedBy: 'The workspace brand menu (replaces the old File/View/Edit menu bar). Holds New session / Save / Save As… / Open Workspace… / Export Workspace… / Export Results… / Copy exit IPs + the Cell-address-bars / Proxy-labels view toggles + Help / Quit.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- grid at 1×1 (single full-window cell) --
    // Captured before the multi-cell launch: with 0 cells live, shrinking to 1×1
    // parks nothing, so the single cell is shown clean.
    await setGrid(win, 1, 1)
    await win.waitForTimeout(400)
    await launchLive(h, ok, [0], ['solo'])
    await expect.poll(() => verifiedCount(win), { timeout: 20000 }).toBeGreaterThanOrEqual(1)
    await win.waitForTimeout(600)
    await neutralize(win)
    await shot(win, {
      state: 'Grid at 1×1 (single full-window cell)',
      file: 'happy-16-grid-1x1.png',
      group: 'happy-path',
      clickPath: 'Launch app → set grid 1×1 (view-bar preset) → Launch a URL + proxy',
      clicks: 2,
      reachedBy: 'Grid preset (1×1) or the Custom popover spinners. One cell fills the entire grid area with its chrome strip + verified IP badge.',
      note: 'Cell body blank (native view not captured) — see manifest header.',
    })

    // -- live 3×4 grid --
    await setGrid(win, 3, 4)
    await win.waitForTimeout(300)
    const slots = Array.from({ length: 12 }, (_, i) => i)
    await launchLive(h, ok, slots, slots.map((s) => `cell${s}`))
    await expect.poll(() => verifiedCount(win), { timeout: 25000 }).toBeGreaterThanOrEqual(6)
    await win.waitForTimeout(1000)
    await neutralize(win)
    await shot(win, {
      state: 'Live 3×4 grid (12 cells, verified proxies)',
      file: 'happy-09-live-grid-3x4.png',
      group: 'happy-path',
      clickPath: 'Launch app → set grid 3×4 → Launch URLs + proxies',
      clicks: 3,
      reachedBy: 'Each cell shows its chrome strip + verified IP badge (203.0.113.7 · San Francisco).',
      note: 'Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot. Chrome strips, status dots and IP badges are renderer DOM and render faithfully.',
    })
    {
      const c = await chromeClipFor(win, 0)
      if (c) await crop(win, c, {
        state: 'Per-cell chrome strip — verified proxy (close-up)',
        file: 'happy-09b-cell-chrome-verified-closeup.png',
        group: 'close-up',
        clickPath: 'Live 3×4 grid',
        clicks: 3,
        reachedBy: 'Top strip of a live cell (status dot · nick · reload · solo · mute · park · close).',
      })
    }

    // -- Inspector — per-cell controls (re-verify, proxy, emulation moved here) --
    await win.locator('[data-testid="cell-tile"][data-slot="0"]').click()
    await win.getByTestId('inspector').waitFor({ state: 'visible' })
    await win.waitForTimeout(400)
    await neutralize(win)
    await shot(win, {
      state: 'Inspector — focused cell (re-verify / proxy / emulation moved here)',
      file: 'happy-10-cell-reload-menu.png',
      group: 'happy-path',
      clickPath: 'Live grid → click a cell to focus it',
      clicks: 1,
      reachedBy: 'The right Inspector reflects the focused cell. The per-cell re-verify ("Re-test"), proxy edit, per-cell device/viewport/zoom and session/resources controls that used to live in the cell chrome overflow menu now live here.',
    })
    await crop(win, win.getByTestId('inspector'), {
      state: 'Inspector panel (close-up)',
      file: 'happy-11-cell-overflow-menu.png',
      group: 'close-up',
      clickPath: 'Live grid → click a cell',
      clicks: 1,
      reachedBy: 'The Inspector (Live page / Proxy verification / Proxy / Identity & emulation / Session & resources).',
    })

    // -- Mirror / Co-pilot mode (leader + followers) --
    await win.evaluate(() => window.panoptly.mirror.setMode(true))
    await win.evaluate(() => window.panoptly.mirror.setLeader(0))
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'Mirror / Co-pilot mode — leader + followers',
      file: 'happy-12-mirror-mode.png',
      group: 'happy-path',
      clickPath: 'Live grid (≥2 cells) → click the Mirror toggle in the toolbar; click "Lead" on a follower to switch leader',
      clicks: 1,
      reachedBy: 'Toolbar Mirror pill (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER"; followers = "SYNC" / "Lead". Back/Forward broadcast buttons appear beside the pill.',
    })
    await crop(win, { x: 0, y: 88, width: Math.round(WIN_W / 2) + 60, height: Math.round((WIN_H - 88) / 3) + 40 }, {
      state: 'Mirror leader + follower rings/badges (close-up)',
      file: 'happy-12b-mirror-rings-closeup.png',
      group: 'close-up',
      clickPath: 'Mirror mode on',
      clicks: 1,
      reachedBy: 'Toolbar mirror toggle.',
    })
    await win.evaluate(() => window.panoptly.mirror.setMode(false))
    await win.waitForTimeout(400)

    // ── FAILURE / EDGE ──────────────────────────────────────────────────────
    await injectAuthFail(app, 1)
    await injectTimeout(app, 2)
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'Failure — auth-failed (cell 1) & timed-out (cell 2) proxy status in the grid',
      file: 'fail-01-proxy-status-grid.png',
      group: 'failure-edge',
      clickPath: 'Live grid → a proxy fails verification (here: deterministic auth=407 on cell 1, timeout on cell 2)',
      clicks: 0,
      reachedBy: 'No affordance — status is pushed by the verifier. Failed cells get a red status dot + "Proxy down" in the footer; the IP/geo text is replaced by the error label.',
      note: 'Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism (no 12s timeout wait / no non-loopback dependency).',
    })
    {
      const c1 = await chromeClipFor(win, 1)
      if (c1) await crop(win, c1, {
        state: 'Auth-failed cell chrome (close-up)',
        file: 'fail-01b-auth-chrome-closeup.png',
        group: 'close-up',
        clickPath: 'Failed proxy on cell 1',
        clicks: 0,
        reachedBy: 'Verifier push.',
      })
      const c2 = await chromeClipFor(win, 2)
      if (c2) await crop(win, c2, {
        state: 'Timed-out cell chrome (close-up)',
        file: 'fail-01c-timeout-chrome-closeup.png',
        group: 'close-up',
        clickPath: 'Failed proxy on cell 2',
        clicks: 0,
        reachedBy: 'Verifier push.',
      })
    }

    // -- failure shown in the Table view (the Proxy-status column) --
    await injectAuthFail(app, 1)
    await injectTimeout(app, 2)
    await setView(win, 'table')
    await win.waitForTimeout(300)
    await neutralize(win)
    await shot(win, {
      state: 'Failure — proxy status column in the Table view',
      file: 'fail-03-proxy-status-table.png',
      group: 'failure-edge',
      clickPath: 'View bar ▸ Table → the Proxy-status column reflects the same auth/timeout failures',
      clicks: 1,
      reachedBy: 'The Table "Proxy status" column shows DOWN (red) for the failed cells; hover gives the detail. Mirrors the grid chrome exactly.',
    })

    // -- bulk Close via Table select-mode bulk bar (replaces the old "Close All") --
    await toolbar(win).getByRole('button', { name: 'Select' }).click()
    await win.waitForTimeout(200)
    await tableView(win).getByRole('checkbox', { name: 'Select all' }).check()
    await win.getByTestId('bulk-bar').waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await neutralize(win)
    await shot(win, {
      state: 'Table select-mode bulk bar (replaces "Close All")',
      file: 'fail-04-close-all-confirm.png',
      group: 'failure-edge',
      clickPath: 'View bar ▸ Table → Select → check "Select all"',
      clicks: 3,
      reachedBy: 'Select mode + "Select all" reveals the bulk-action bar (Verify / Reload / Mute / Close) — the new home of the old "Close All".',
    })
    await crop(win, win.getByTestId('bulk-bar'), {
      state: 'Bulk-action bar (close-up)',
      file: 'fail-04b-close-all-confirm-closeup.png',
      group: 'close-up',
      clickPath: 'Table ▸ Select ▸ Select all',
      clicks: 3,
      reachedBy: 'The table bulk bar.',
    })
    // Leave select mode without closing anything.
    await toolbar(win).getByRole('button', { name: 'Select' }).click()
    await win.waitForTimeout(200)

    // -- empty / no-results (a free-text filter that matches nothing) --
    await win.getByRole('textbox', { name: /Search cells/i }).fill('zzz-no-such-cell')
    await win.keyboard.press('Enter')
    await win.waitForTimeout(400)
    await neutralize(win)
    await shot(win, {
      state: 'Empty / no-results — filtered Table with zero matches',
      file: 'edge-05-table-no-results.png',
      group: 'failure-edge',
      clickPath: 'Table view → type a query in the toolbar search that matches no cell → Enter',
      clicks: 1,
      reachedBy: 'The toolbar live-search filters the Table; a no-match query shows the empty state with a "Clear filter" affordance.',
    })
    await win.getByRole('textbox', { name: /Search cells/i }).fill('')
    await win.keyboard.press('Enter')
    await win.waitForTimeout(300)

    // -- table-row → cell hover glow --
    await setView(win, 'split')
    await tableRows(win).first().hover()
    await win.waitForTimeout(400)
    await shot(win, {
      state: 'Hover — table row → cell highlight sync (glow)',
      file: 'hover-06-row-to-cell-glow.png',
      group: 'hover-focus',
      clickPath: 'View bar ▸ Split → hover a table row',
      clicks: 1,
      reachedBy: 'Hover-only. The hovered row gets a brand background; the matching grid cell simultaneously gets a brand ring + shadow (IPC hover sync). Split shows the table over the live grid.',
    })
    await setView(win, 'grid')

    // -- malformed proxy lines flagged in the Import sheet preview --
    await win.getByTestId('launch-button').click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.getByText('Launch from list').waitFor()
    await win.getByRole('textbox', { name: /^Proxies/ }).fill('not-a-proxy\nbad-line-two\ngarbage@@@\njust some words')
    await win.waitForTimeout(600)
    await neutralize(win)
    await shot(win, {
      state: 'Malformed proxy lines flagged in the Import sheet preview',
      file: 'fail-07-import-malformed-test.png',
      group: 'failure-edge',
      clickPath: 'Launch → paste malformed proxy lines',
      clicks: 1,
      reachedBy: 'The Import sheet preview table flags each malformed line as "invalid" in its STATUS column; the footer tallies them. "Verify proxies" probes the valid ones.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // -- parked tray (shrink the grid so excess live cells park) → WorkspaceRail --
    await setGrid(win, 1, 2)
    await win.waitForTimeout(800)
    await win.getByTestId('workspace-rail').getByText(/Parked ·/i).first().waitFor({ state: 'visible' }).catch(() => {})
    await neutralize(win)
    await shot(win, {
      state: 'Parked tray in the WorkspaceRail (cells parked by shrinking the grid)',
      file: 'happy-13-parked-dock.png',
      group: 'happy-path',
      clickPath: 'Live grid → shrink the grid so live cells exceed the slots',
      clicks: 1,
      reachedBy: 'Parked cells (sessions preserved/dormant) collect in the left WorkspaceRail "Parked" section, each with Restore + Discard. Replaces the old bottom MessageBar dock.',
    })
    await crop(win, win.getByTestId('workspace-rail'), {
      state: 'WorkspaceRail — parked section (close-up)',
      file: 'happy-14-parked-drawer.png',
      group: 'close-up',
      clickPath: 'Parked cells in the rail',
      clicks: 1,
      reachedBy: 'The left WorkspaceRail (Workspace / Proxy pools / Parked / Credential store).',
    })

    // -- slot table at 5×6 (Table view) --
    await setGrid(win, 5, 6)
    await win.waitForTimeout(400)
    await setView(win, 'table')
    await win.waitForTimeout(600)
    await neutralize(win)
    await shot(win, {
      state: 'Slot table at 5×6 (30 slots, bulk)',
      file: 'happy-15-slot-table-5x6.png',
      group: 'happy-path',
      clickPath: 'Set grid to 5×6 (view-bar Custom) → view bar ▸ Table',
      clicks: 2,
      reachedBy: 'Grid preset + Table view. Sticky header, sortable columns, click-to-edit Label / Proxy / URL cells.',
    })
    const stb = await tableView(win).boundingBox()
    await crop(win, stb ? { x: Math.max(0, stb.x), y: Math.max(0, stb.y - 2), width: stb.width, height: 330 } : { x: 0, y: 96, width: WIN_W, height: 330 }, {
      state: 'Slot table — header + rows (close-up)',
      file: 'happy-15b-slot-table-closeup.png',
      group: 'close-up',
      clickPath: 'Slot table at 5×6',
      clicks: 2,
      reachedBy: 'Table view.',
    })
  } finally {
    await h.close()
  }
})

// ───────────────────────────────────────────────────────────────────────────
// 3) THEME — key states in light theme
// ───────────────────────────────────────────────────────────────────────────
test('light theme (key states)', async () => {
  test.setTimeout(180000)
  const h = await launch({ seedOnboarding: true })
  const { win } = h
  try {
    const ok = await startTaggingProxy('ok')
    // Theme is a toolbar SegmentedControl (Dark / Light), not a View-menu item.
    await toolbar(win).getByRole('radio', { name: 'Light' }).click()
    await win.waitForTimeout(500)
    await win.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' })

    await setView(win, 'table')
    await neutralize(win)
    await shot(win, {
      state: 'Table view — light theme',
      file: 'theme-01-config-panel-light.png',
      group: 'theme',
      clickPath: 'Launch app → toolbar theme ▸ Light → view bar ▸ Table',
      clicks: 2,
      reachedBy: 'Toolbar theme toggle (persisted in localStorage; default theme is dark).',
    })

    await setView(win, 'grid')
    await neutralize(win)
    await shot(win, {
      state: 'Empty grid — light theme',
      file: 'theme-02-empty-grid-light.png',
      group: 'theme',
      clickPath: 'Light theme → view bar ▸ Grid',
      clicks: 2,
      reachedBy: 'Theme toggle + view bar.',
    })

    await setGrid(win, 2, 3)
    await win.waitForTimeout(300)
    await launchLive(h, ok, [0, 1, 2, 3, 4, 5], ['a', 'b', 'c', 'd', 'e', 'f'])
    await win.waitForTimeout(1200)
    await neutralize(win)
    await shot(win, {
      state: 'Live grid — light theme',
      file: 'theme-03-live-grid-light.png',
      group: 'theme',
      clickPath: 'Light theme → set 2×3 → Launch',
      clicks: 3,
      reachedBy: 'launchBatch.',
      note: 'Cell bodies blank (native views not captured) — see manifest header.',
    })

    await toolbar(win).getByRole('button', { name: 'Settings' }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.waitForTimeout(250)
    await shot(win, {
      state: 'Settings dialog — light theme',
      file: 'theme-04-settings-light.png',
      group: 'theme',
      clickPath: 'Light theme → toolbar gear (Settings)',
      clicks: 3,
      reachedBy: 'Toolbar gear button.',
    })
    await win.keyboard.press('Escape')
  } finally {
    await h.close()
  }
})

// ── Manifest (written once, after every shot has been recorded) ───────────────
test.afterAll(async () => {
  const groups: Group[] = ['onboarding', 'happy-path', 'failure-edge', 'hover-focus', 'theme', 'close-up']
  const groupTitle: Record<Group, string> = {
    onboarding: 'First run / onboarding',
    'happy-path': 'Happy path',
    'failure-edge': 'Failure / edge states',
    'hover-focus': 'Hover / focus states',
    theme: 'Theme (light)',
    'close-up': 'Dense-area close-ups',
  }
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  let md = `# Panoptly — UX review screenshots\n\n`
  md += `Captured by \`tests/e2e/ux-screens.spec.ts\` (reuses the E2E harness). All shots are\n`
  md += `**deterministic**: the offline IP-echo stub returns a fixed \`203.0.113.7 · San Francisco\`,\n`
  md += `so every verified badge reads identically; the two proxy-failure states (auth / timeout)\n`
  md += `are produced by pushing the production \`cell:proxy-verified\` IPC from main.\n\n`
  md += `> **Capture scope:** live-cell BODIES read blank. Native \`WebContentsView\` page content is\n`
  md += `> composited above the renderer by the OS and is *not* captured by a renderer screenshot.\n`
  md += `> Everything under review here — toolbar, view bar, table, rail, inspector, dialogs, per-cell\n`
  md += `> chrome strip, status dots, IP badges, mirror rings — is renderer DOM and renders faithfully.\n\n`
  md += `Window: ${WIN_W}×${WIN_H}, animations disabled for stable frames. "Clicks" counts pointer\n`
  md += `clicks from a cold start; keyboard shortcuts are noted where they exist.\n\n`
  for (const g of groups) {
    const rows = manifest.filter((m) => m.group === g)
    if (rows.length === 0) continue
    md += `## ${groupTitle[g]}\n\n`
    md += `| State | File | Clicks | Click path from cold start | Reached by |\n`
    md += `|---|---|---|---|---|\n`
    for (const m of rows) md += `| ${esc(m.state)} | \`${m.file}\` | ${m.clicks} | ${esc(m.clickPath)} | ${esc(m.reachedBy)} |\n`
    md += `\n`
    for (const m of rows.filter((r) => r.note)) md += `- _${esc(m.file)}_: ${esc(m.note!)}\n`
    md += `\n`
  }
  writeFileSync(path.join(OUT, 'manifest.md'), md, 'utf-8')
  writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8')
})
