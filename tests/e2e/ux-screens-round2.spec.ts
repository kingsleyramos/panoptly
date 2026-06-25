/**
 * UX-review screenshot capture — Round 2 (post-redesign re-capture).
 *
 * Based on ux-screens.spec.ts. ALL states are re-shot from the current
 * (Stage 8/9) build so every PNG reflects the redesigned UI.
 *
 * Reconciled to the post-redesign UI (see ux-screens.spec.ts for the full
 * rationale): the Fluent config table, the launch-bar Proxies/Grid popovers,
 * the File/View/Edit menu bar, the auto-opening StarterDialog, the ProxyPoolBar
 * popover and the "Close All" confirmation are gone. Proxy pools + parked cells
 * + saved workspaces now live in the left WorkspaceRail; per-cell controls
 * (re-verify, proxy, emulation) live in the right Inspector; bulk actions live
 * in the Table select-mode bulk bar; the status tallies live in the view bar.
 *
 * New / updated states still captured here:
 *   — Export Workspace modal (per-field selection)
 *   — Saved-workspace + empty-state in the rail Workspace menu
 *   — Proxy pools in the WorkspaceRail (empty, name row, saved pool)
 *   — Crashed-cell chrome (inline Relaunch overlay)
 *   — Network/DNS failure chrome ("Unreachable" / network errorType)
 *   — In-Inspector per-cell re-verify ("Re-test")
 *   — Proxy-fail tally in the view-bar status legend
 *   — Always-visible bulk Mute-all in the toolbar
 *   — Settings Verification-endpoint section
 *   — MissingCredsDialog (passwords needed after opening a shared workspace)
 *
 * Determinism: the IP-echo stub returns a fixed payload (203.0.113.7 · San
 * Francisco). Auth / timeout / network verifications are injected via the
 * production cell:proxy-verified IPC; crashed-cell state is injected via a
 * grid:state-update push. The MissingCredsDialog is triggered via the
 * proxy:missing-creds-push IPC event from main.
 *
 * Capture scope caveat: native cell content (web pages inside live
 * WebContentsViews) is composited above the renderer by the OS and is NOT
 * captured by a renderer screenshot — live-cell BODIES read blank. Panoptly's
 * own chrome (toolbar, view bar, table, rail, inspector, dialogs, per-cell
 * chrome strip, status dots, badges, rings) is renderer DOM and renders
 * faithfully.
 *
 * Run:  npx playwright test ux-screens-round2
 */
import { test, expect, _electron, chromium } from '@playwright/test'
import type { ElectronApplication, Page, Browser, Locator } from '@playwright/test'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { startIpEchoStub, startTaggingProxy, startContentServer } from './servers'
import type { IpEchoStub, TaggingProxy, ContentServer } from './servers'

const ROOT = process.cwd()
const OUT = path.resolve(ROOT, 'qa', 'round2', 'ux-screens')
const CDP_PORT = 9344  // distinct from the shared fixture (9222) and Round 1 (9333)
const WIN_W = 1600
const WIN_H = 1000

mkdirSync(OUT, { recursive: true })

// ── Manifest accumulation ────────────────────────────────────────────────────
type Group =
  | 'onboarding'
  | 'happy-path'
  | 'failure-edge'
  | 'hover-focus'
  | 'theme'
  | 'close-up'
  | 'workspace'
  | 'proxy-pool'
  | 'new-health'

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

// ── Launch ────────────────────────────────────────────────────────────────────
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
  const userDataDir = mkdtempSync(path.join(tmpdir(), 'panoptly-r2-'))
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

// ── Renderer/main helpers ─────────────────────────────────────────────────────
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
const injectNetworkError = (app: ElectronApplication, slot: number): Promise<void> =>
  pushVerified(app, { slotIndex: slot, ip: '', geo: '', dead: true, errorType: 'network', errorDetail: 'ERR_NAME_NOT_RESOLVED' })

/**
 * Inject a crashed browser state into a specific slot by pushing a modified
 * grid:state-update from main. The renderer reconciles this just as if main had
 * sent it during a real render-process crash.
 */
const injectCrashed = async (app: ElectronApplication, win: Page, slot: number): Promise<void> => {
  const gs = await win.evaluate(() => window.panoptly.getGridState())
  const modified = {
    ...gs,
    cells: gs.cells.map((c: { slotIndex: number; [k: string]: unknown }) =>
      c.slotIndex === slot ? { ...c, status: 'crashed' } : c,
    ),
  }
  await app.evaluate(({ BrowserWindow }, state) => {
    BrowserWindow.getAllWindows()[0].webContents.send('grid:state-update', state)
  }, modified)
}

/** Push the missing-creds dialog via the production IPC push event. */
const injectMissingCreds = (app: ElectronApplication, needs: { host: string; port: number; username: string }[]): Promise<void> =>
  app.evaluate(({ BrowserWindow }, n) => {
    BrowserWindow.getAllWindows()[0].webContents.send('proxy:missing-creds-push', n)
  }, needs)

const toolbar = (w: Page): Locator => w.getByTestId('toolbar')
const tableView = (w: Page): Locator => w.getByTestId('table-view')
const tableRows = (w: Page): Locator => w.locator('[data-testid="table-view"] tbody tr')
const rail = (w: Page): Locator => w.getByTestId('workspace-rail')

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
test('onboarding (starter dialog)', async () => {
  test.setTimeout(120000)
  const h = await launch({ seedOnboarding: false })
  try {
    await neutralize(h.win)
    await shot(h.win, {
      state: 'Default state on first launch (empty grid, no auto-modal)',
      file: 'onboarding-02-default-collapsed.png',
      group: 'onboarding',
      clickPath: 'Launch app (genuine first run)',
      clicks: 0,
      reachedBy: 'Fresh userData lands on the empty grid (the redesign does NOT auto-open a starter modal).',
    })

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
      reachedBy: 'Summoned from the workspace brand menu ("New session"). Four on-ramp cards.',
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
  test.setTimeout(480000)
  const h = await launch({ seedOnboarding: true })
  const { win, app } = h
  try {
    await installVerifySink(win)
    const ok = await startTaggingProxy('ok')

    // -- empty grid (default view) --
    await neutralize(win)
    await shot(win, {
      state: 'Empty grid (default view)',
      file: 'happy-02-empty-grid.png',
      group: 'happy-path',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'Default view for a returning user. The first empty slot hints at the toolbar Launch button.',
    })
    await crop(win, win.locator('[data-testid="cell-tile"][data-slot="0"]'), {
      state: 'Empty cell tile — onboarding hint (close-up)',
      file: 'happy-02b-empty-cell-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'First empty slot.',
    })

    // -- Table view (replaces the old config table) --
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
      reachedBy: 'The flat toolbar over the view bar.',
    })
    await setView(win, 'grid')

    // -- Launch from list (Import sheet) --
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
      reachedBy: 'Three line-numbered paste columns (Labels · Proxies · URLs) + a preview/verify table. Replaces the old launch-bar Proxies popover.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Grid layout & presets popover --
    await win.getByRole('button', { name: /Custom grid size/i }).click()
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'Grid layout & presets popover',
      file: 'happy-04-grid-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → view bar ▸ "Custom…" (Grid presets)',
      clicks: 1,
      reachedBy: 'The view-bar grid presets + a "Custom…" popover with rows/cols spinners.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Settings dialog (single scrollable column) --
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
      reachedBy: 'A single scrollable column of sections: Defaults / Launch / Privacy / Crash recovery / Memory governor / Verification endpoint.',
      note: 'Settings is no longer tabbed — it is one scrolling dialog.',
    })
    // NEW: Verification endpoint section (the IP-echo URL field).
    await win.getByText('Verification endpoint').scrollIntoViewIfNeeded()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Settings — Verification endpoint section',
      file: 'new-settings-verification.png',
      group: 'new-health',
      clickPath: 'Launch app → Settings → scroll to "Verification endpoint"',
      clicks: 1,
      reachedBy: 'The Verification-endpoint section: the IP-echo URL fetched through each cell\'s proxy to detect the exit IP, with a "Reset to default" link.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- Workspace brand menu --
    await openWorkspaceMenu(win)
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Workspace menu open',
      file: 'happy-07-file-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click the workspace name (brand menu)',
      clicks: 1,
      reachedBy: 'New session / Save / Save As… / Open Workspace… / Export Workspace… / Export Results… / Copy exit IPs + view toggles + Help / Quit.',
    })

    // NEW (C4): Export Workspace modal — tick which fields travel into a shared file
    await win.getByRole('menuitem', { name: /Export Workspace/i }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.getByText('Export Workspace').first().waitFor()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Export Workspace — field-selection modal',
      file: 'new-workspace-export-submenu.png',
      group: 'workspace',
      clickPath: 'Workspace menu → Export Workspace…',
      clicks: 1,
      reachedBy: 'Export Workspace… opens a modal: tick Cell URLs / Proxy endpoints / Mobile emulation. The grid layout + cells always travel; passwords never leave.',
    })
    await crop(win, win.getByRole('dialog'), {
      state: 'Export Workspace modal (close-up)',
      file: 'new-workspace-export-submenu-closeup.png',
      group: 'close-up',
      clickPath: 'Workspace menu ▸ Export Workspace…',
      clicks: 1,
      reachedBy: 'Per-field checkboxes + a summary line of what is included.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- grid at 1×1 --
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
      clickPath: 'Launch app → set grid 1×1 → Launch a URL + proxy',
      clicks: 2,
      reachedBy: 'One cell fills the entire grid area with its chrome strip + verified IP badge.',
      note: 'Cell body blank (native view not captured) — see manifest header.',
    })

    // -- Live 3×4 grid --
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
      reachedBy: 'Each cell shows its chrome strip: status dot + nick + reload / solo / mute / park / close + verified IP badge in the footer.',
      note: 'Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot.',
    })
    {
      const c = await chromeClipFor(win, 0)
      if (c) await crop(win, c, {
        state: 'Per-cell chrome strip — verified proxy (close-up)',
        file: 'happy-09b-cell-chrome-verified-closeup.png',
        group: 'close-up',
        clickPath: 'Live 3×4 grid',
        clicks: 3,
        reachedBy: 'Top strip of a live cell.',
      })
    }

    // NEW: Always-visible bulk Mute-all in toolbar row 1 (visible once cells are live) --
    await crop(win, { x: 0, y: 0, width: WIN_W, height: 44 }, {
      state: 'Always-visible bulk cluster — Verify/Reload/Mute-all (close-up)',
      file: 'new-bulk-cluster-closeup.png',
      group: 'new-health',
      clickPath: 'Live grid (any cells running)',
      clicks: 0,
      reachedBy: 'The toolbar carries always-on Verify all / Reload all / Mute all buttons (no menu needed) for the big-grid workflow.',
    })

    // NEW: Proxy-fail tally in the view-bar status legend ──────────────────────
    await injectAuthFail(app, 0)
    await injectAuthFail(app, 1)
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'View-bar status legend — browser-live vs proxy-fail split',
      file: 'new-proxy-dead-count.png',
      group: 'new-health',
      clickPath: 'Live grid → proxy verifications fail (2 cells get auth-fail)',
      clicks: 0,
      reachedBy: 'Injected via cell:proxy-verified IPC. The view-bar status legend shows the always-on tallies (Live / Loading / Idle / Dead / Crashed) plus a "Proxy fail" item that appears only when non-zero. Each carries title="N <label>".',
      note: 'Browser-load and proxy-health are distinct signals: a page can show as live while the proxy is dead.',
    })
    await crop(win, { x: 0, y: 44, width: WIN_W, height: 52 }, {
      state: 'View-bar status legend (close-up)',
      file: 'new-status-badges-closeup.png',
      group: 'close-up',
      clickPath: 'Live grid → proxy failures',
      clicks: 0,
      reachedBy: 'The view-bar status legend cluster.',
    })

    // Reset injected state by re-verifying cell 0 and 1 as ok
    await pushVerified(app, { slotIndex: 0, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
    await pushVerified(app, { slotIndex: 1, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
    await win.waitForTimeout(300)

    // -- Inspector — per-cell controls (re-verify / proxy / emulation moved here) --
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
      reachedBy: 'The right Inspector reflects the focused cell. Per-cell controls that used to live in the cell-chrome overflow/reload menus now live here.',
    })
    await crop(win, win.getByTestId('inspector'), {
      state: 'Inspector panel (close-up)',
      file: 'happy-11-cell-overflow-menu.png',
      group: 'close-up',
      clickPath: 'Live grid → click a cell',
      clicks: 1,
      reachedBy: 'The Inspector (Live page / Proxy verification / Proxy / Identity & emulation / Session & resources).',
    })

    // NEW: In-Inspector per-cell re-verify ("Re-test") close-up ────────────────
    {
      const reverify = win.getByTestId('inspector').getByRole('button', { name: 'Re-test' })
      if (await reverify.count()) {
        const box = await reverify.boundingBox()
        if (box) await crop(win, { x: Math.max(0, box.x - 220), y: Math.max(0, box.y - 8), width: 300, height: 40 }, {
          state: 'In-Inspector per-cell re-verify ("Re-test", close-up)',
          file: 'new-reverify-button-closeup.png',
          group: 'new-health',
          clickPath: 'Live cell (verified) → focus it → Inspector ▸ Proxy verification',
          clicks: 1,
          reachedBy: 'The Inspector\'s "Proxy verification" section carries a "Re-test" action (shown for any cell with a proxy). One click re-verifies THIS cell\'s proxy without relaunching it. (The old in-chrome shield-checkmark moved here.)',
        })
      }
    }

    // -- Mirror mode --
    await win.evaluate(() => window.panoptly.mirror.setMode(true))
    await win.evaluate(() => window.panoptly.mirror.setLeader(0))
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'Mirror / Co-pilot mode — leader + followers',
      file: 'happy-12-mirror-mode.png',
      group: 'happy-path',
      clickPath: 'Live grid (≥2 cells) → click the Mirror toggle in the toolbar',
      clicks: 1,
      reachedBy: 'Toolbar Mirror pill, disabled below 2 live cells. Leader = solid brand ring + "LEADER"; followers = "SYNC" / "Lead". Back/Forward broadcast buttons appear beside the pill.',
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
      clickPath: 'Live grid → deterministic auth=407 on cell 1, timeout on cell 2',
      clicks: 0,
      reachedBy: 'No affordance — status is pushed by the verifier. Failed cells get a red status dot + "Proxy down" in the footer.',
      note: 'Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism.',
    })
    {
      const c1 = await chromeClipFor(win, 1)
      if (c1) await crop(win, c1, {
        state: 'Auth-failed cell chrome (close-up)',
        file: 'fail-01b-auth-chrome-closeup.png',
        group: 'close-up',
        clickPath: 'Failed proxy (auth) on cell 1',
        clicks: 0,
        reachedBy: 'Verifier push.',
      })
      const c2 = await chromeClipFor(win, 2)
      if (c2) await crop(win, c2, {
        state: 'Timed-out cell chrome (close-up)',
        file: 'fail-01c-timeout-chrome-closeup.png',
        group: 'close-up',
        clickPath: 'Failed proxy (timeout) on cell 2',
        clicks: 0,
        reachedBy: 'Verifier push.',
      })
    }

    // NEW: Network/DNS error (Unreachable) ─────────────────────────────────────
    await injectNetworkError(app, 3)
    await win.waitForTimeout(300)
    {
      const c3 = await chromeClipFor(win, 3)
      if (c3) {
        await shot(win, {
          state: 'Network/DNS error cell — network errorType',
          file: 'new-fail-network-grid.png',
          group: 'new-health',
          clickPath: 'Live grid → proxy verification fails with a network error (DNS / connection refused)',
          clicks: 0,
          reachedBy: 'Verifier push with errorType: "network". A distinct failure category from auth (407) and timeout; the detail names the specific error code (ERR_NAME_NOT_RESOLVED).',
          note: 'A third distinct proxy-failure category.',
        })
        await crop(win, c3, {
          state: 'Network-error cell chrome (close-up)',
          file: 'new-fail-network-closeup.png',
          group: 'close-up',
          clickPath: 'Failed proxy (network error) on cell 3',
          clicks: 0,
          reachedBy: 'Verifier push errorType: "network".',
        })
      }
    }

    // NEW: Crashed cell state — inline Relaunch overlay ─────────────────────────
    await injectCrashed(app, win, 4)
    await win.waitForTimeout(400)
    {
      const tile = win.locator('[data-testid="cell-tile"][data-slot="4"]')
      const tb = await tile.boundingBox()
      if (tb) {
        await shot(win, {
          state: 'Crashed-cell chrome — inline Relaunch overlay',
          file: 'new-fail-crashed-grid.png',
          group: 'new-health',
          clickPath: 'A cell\'s renderer process crashes (injected via grid:state-update)',
          clicks: 0,
          reachedBy: 'Render-process crash signal: the cell shows a crash overlay (Zap icon) with an inline "Reload" (relaunch) button — a crashed cell can\'t use the standard reload, so relaunch is the recovery path.',
          note: 'The relaunch button launches a fresh WebContentsView preserving the proxy and URL.',
        })
        await crop(win, { x: Math.max(0, tb.x), y: Math.max(0, tb.y), width: tb.width, height: tb.height }, {
          state: 'Crashed cell tile — crash overlay + Reload (close-up)',
          file: 'new-fail-crashed-closeup.png',
          group: 'close-up',
          clickPath: 'Cell 4 crash injected',
          clicks: 0,
          reachedBy: 'Grid:state-update push with status: "crashed".',
        })
      }
    }

    // -- IP badge hover → error detail tooltip (footer IP badge) --
    await injectAuthFail(app, 1)
    await win.waitForTimeout(200)
    await win.locator('[data-testid="cell-tile"][data-slot="1"]').hover().catch(() => {})
    await win.waitForTimeout(500)
    await shot(win, {
      state: 'Failed-cell footer — proxy error label',
      file: 'fail-02-ip-badge-error-tooltip.png',
      group: 'hover-focus',
      clickPath: 'Failed proxy → hover the cell',
      clicks: 0,
      reachedBy: 'A failed cell\'s footer reads "Proxy down" in place of the IP/geo; the Inspector and Table carry the full categorised reason.',
    })

    // -- failure in the Table view --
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
      reachedBy: 'The Table "Proxy status" column shows DOWN (red); hover gives the reason. Mirrors the grid chrome exactly.',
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
      clickPath: 'Table view → type a query that matches no cell → Enter',
      clicks: 1,
      reachedBy: 'The toolbar live-search filters the Table; a no-match query shows the empty state with a "Clear filter" affordance.',
    })
    await win.getByRole('textbox', { name: /Search cells/i }).fill('')
    await win.keyboard.press('Enter')
    await win.waitForTimeout(300)

    // -- table-row → cell hover glow (Split) --
    await setView(win, 'split')
    await tableRows(win).first().hover()
    await win.waitForTimeout(400)
    await shot(win, {
      state: 'Hover — table row → cell highlight sync (glow)',
      file: 'hover-06-row-to-cell-glow.png',
      group: 'hover-focus',
      clickPath: 'View bar ▸ Split → hover a table row',
      clicks: 1,
      reachedBy: 'Hover-only. The hovered row gets a brand background; the matching grid cell gets a brand ring + shadow (IPC hover sync). Split shows the table over the live grid.',
    })
    await setView(win, 'grid')

    // -- malformed proxy lines flagged in the Import sheet --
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
      reachedBy: 'The Import sheet preview table flags each malformed line as "invalid"; the footer tallies them. "Verify proxies" probes the valid ones.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // -- parked tray (shrink the grid so excess live cells park) → WorkspaceRail --
    await setGrid(win, 1, 2)
    await win.waitForTimeout(800)
    await rail(win).getByText(/Parked ·/i).first().waitFor({ state: 'visible' }).catch(() => {})
    await neutralize(win)
    await shot(win, {
      state: 'Parked tray in the WorkspaceRail',
      file: 'happy-13-parked-dock.png',
      group: 'happy-path',
      clickPath: 'Live grid → shrink the grid so live cells exceed the slots',
      clicks: 1,
      reachedBy: 'Parked cells collect in the left WorkspaceRail "Parked" section, each with Restore + Discard. Replaces the old bottom MessageBar dock.',
    })
    await crop(win, rail(win), {
      state: 'WorkspaceRail — parked section (close-up)',
      file: 'happy-14-parked-drawer.png',
      group: 'close-up',
      clickPath: 'Parked cells in the rail',
      clicks: 1,
      reachedBy: 'The left WorkspaceRail.',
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
      clickPath: 'Set grid to 5×6 → view bar ▸ Table',
      clicks: 2,
      reachedBy: 'Sticky header, sortable columns, click-to-edit Label / Proxy / URL cells.',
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
// 3) NEW STATES — workspace + proxy-pool flows + MissingCredsDialog (dark)
// ───────────────────────────────────────────────────────────────────────────
test('workspace, proxy-pool, and missing-creds flows (dark)', async () => {
  test.setTimeout(300000)
  const h = await launch({ seedOnboarding: true })
  const { win, app } = h
  try {
    const ok = await startTaggingProxy('ok')
    await installVerifySink(win)

    // ── Seed a named workspace ──────────────────────────────────────────────
    await setGrid(win, 2, 3)
    await win.waitForTimeout(300)
    await launchBatch(win, [
      { slotIndex: 0, proxyLine: ok.hostPort, url: `${h.content.url}ws-a` },
      { slotIndex: 1, proxyLine: ok.hostPort, url: `${h.content.url}ws-b` },
    ])
    await expect.poll(() => liveCount(win), { timeout: 20000 }).toBeGreaterThanOrEqual(2)
    // Save a named workspace via the IPC the rail uses (workspace.save).
    await win.evaluate(async () => {
      const snap = await window.panoptly.session.snapshot()
      await window.panoptly.workspace.save('My Project', snap)
    })
    await win.waitForTimeout(400)

    // -- Rail Workspace menu — with a saved workspace listed ──────────────────
    await rail(win).getByRole('button', { name: 'Workspace menu' }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.getByRole('menuitem', { name: 'My Project' }).waitFor({ state: 'visible' }).catch(() => {})
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Rail Workspace menu — saved workspace listed',
      file: 'new-workspaces-submenu-saved.png',
      group: 'workspace',
      clickPath: 'WorkspaceRail → Workspace menu (after saving "My Project")',
      clicks: 1,
      reachedBy: 'The rail\'s Workspace menu lists saved workspaces as menu items (click to restore), below New session / Save / Save As… / Open Workspace….',
    })
    await crop(win, win.getByRole('menu'), {
      state: 'Rail Workspace menu with saved workspace (close-up)',
      file: 'new-workspaces-submenu-saved-closeup.png',
      group: 'close-up',
      clickPath: 'Rail ▸ Workspace menu (workspace saved)',
      clicks: 1,
      reachedBy: 'The menu surface.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // -- Rail Workspace menu — empty state (delete the saved one) ─────────────
    await win.evaluate(async () => {
      const list = await window.panoptly.workspace.list()
      for (const w of list) await window.panoptly.workspace.delete(w.id)
    })
    await win.waitForTimeout(300)
    await rail(win).getByRole('button', { name: 'Workspace menu' }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Rail Workspace menu — empty state (no saved workspaces)',
      file: 'new-workspaces-submenu-empty.png',
      group: 'workspace',
      clickPath: 'Rail → Workspace menu (no workspaces saved)',
      clicks: 1,
      reachedBy: 'With no saved workspaces the menu shows only the file actions (New session / Save / Save As… / Open Workspace…); the "Saved workspaces" group is omitted.',
    })
    await crop(win, win.getByRole('menu'), {
      state: 'Rail Workspace menu empty state (close-up)',
      file: 'new-workspaces-submenu-empty-closeup.png',
      group: 'close-up',
      clickPath: 'Rail ▸ Workspace menu (no workspaces)',
      clicks: 1,
      reachedBy: 'The menu surface.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // ── Proxy pools in the WorkspaceRail ──────────────────────────────────────
    // The ProxyPoolBar popover is gone; proxy pools live in the rail's "Proxy
    // pools" section (New pool… → name row → Save; saved pools list with counts).
    await neutralize(win)
    await shot(win, {
      state: 'Proxy pools in the WorkspaceRail — empty (no saved pools)',
      file: 'new-proxy-pool-bar-empty.png',
      group: 'proxy-pool',
      clickPath: 'Launch app (seeded) — the rail "Proxy pools" section',
      clicks: 0,
      reachedBy: 'The left WorkspaceRail "Proxy pools" section. Empty state: "No saved pools yet." + a "New pool…" affordance. (Replaces the old in-popover ProxyPoolBar.)',
    })
    await crop(win, rail(win), {
      state: 'WorkspaceRail proxy-pools section — empty (close-up)',
      file: 'new-proxy-pool-bar-filled.png',
      group: 'close-up',
      clickPath: 'Rail ▸ Proxy pools',
      clicks: 0,
      reachedBy: 'The rail proxy-pools section.',
    })

    // Open the inline name row (the "New pool…" affordance)
    await rail(win).getByRole('button', { name: /New pool/i }).click()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Proxy pools — name row expanded',
      file: 'new-proxy-pool-save-row.png',
      group: 'proxy-pool',
      clickPath: 'Rail ▸ Proxy pools → "New pool…"',
      clicks: 1,
      reachedBy: 'Clicking "New pool…" reveals an inline name input + Save. Save persists the launch-box proxies to a named pool (keychain-redacted) in userData.',
    })
    await crop(win, rail(win), {
      state: 'Proxy-pools name row (close-up)',
      file: 'new-proxy-pool-save-row-closeup.png',
      group: 'close-up',
      clickPath: 'Rail ▸ Proxy pools ▸ New pool…',
      clicks: 1,
      reachedBy: 'The name row.',
    })

    // Name the pool (Save persists the launch-box proxies under this name; the
    // capture shows the ready-to-save name row, which doesn't depend on the box).
    await win.getByRole('textbox', { name: 'Pool name' }).fill('US Proxies')
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'Proxy pools — name entered, ready to save',
      file: 'new-proxy-pool-load-menu.png',
      group: 'proxy-pool',
      clickPath: 'Rail ▸ Proxy pools ▸ New pool… → type a name',
      clicks: 2,
      reachedBy: 'With a name typed, "Save" persists the pool; saved pools then list with a coloured dot + proxy count + a delete control. (The old separate Load menu / .txt/.csv export submenu were not carried into the redesign — loading a pool is a single click on its row.)',
      note: 'Pool save requires proxies in the launch box; this capture shows the ready-to-save name row.',
    })
    await win.keyboard.press('Escape').catch(() => {})
    await win.waitForTimeout(200)

    // ── MissingCredsDialog ─────────────────────────────────────────────────
    await injectMissingCreds(app, [
      { host: '203.0.113.1', port: 3128, username: 'alice' },
      { host: '198.51.100.7', port: 8080, username: 'bob_proxy' },
    ])
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.getByText(/Re-enter proxy passwords/i).waitFor()
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'MissingCredsDialog — re-enter passwords after opening a shared workspace',
      file: 'new-missing-creds-dialog.png',
      group: 'workspace',
      clickPath: 'Open Workspace… → a shared workspace file that carries proxy endpoints but no passwords',
      clicks: 2,
      reachedBy: 'Auto-shown when a workspace open/restore leaves proxies without a stored password. Each proxy host:user pair gets an inline password input. "Skip" leaves cells parked; "Save passwords" stores each in the OS keychain.',
      note: 'Injected via proxy:missing-creds-push (the production IPC event). Passwords are stored in the OS keychain, never in the workspace file.',
    })
    await crop(win, win.getByRole('dialog'), {
      state: 'MissingCredsDialog (close-up)',
      file: 'new-missing-creds-dialog-closeup.png',
      group: 'close-up',
      clickPath: 'Open shared workspace → missing creds prompt',
      clicks: 2,
      reachedBy: 'Dialog surface.',
    })
    await win.getByRole('button', { name: /Skip/i }).click()
    await win.waitForTimeout(300)
  } finally {
    await h.close()
  }
})

// ───────────────────────────────────────────────────────────────────────────
// 4) THEME — key states in light theme
// ───────────────────────────────────────────────────────────────────────────
test('light theme (key states)', async () => {
  test.setTimeout(180000)
  const h = await launch({ seedOnboarding: true })
  const { win } = h
  try {
    const ok = await startTaggingProxy('ok')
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
      clickPath: 'Launch app → theme ▸ Light → view bar ▸ Grid',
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

// ── Manifest (written once after every shot) ──────────────────────────────────
test.afterAll(async () => {
  const groups: Group[] = [
    'onboarding', 'happy-path', 'failure-edge', 'hover-focus',
    'theme', 'workspace', 'proxy-pool', 'new-health', 'close-up',
  ]
  const groupTitle: Record<Group, string> = {
    onboarding:      'First run / onboarding',
    'happy-path':    'Happy path',
    'failure-edge':  'Failure / edge states',
    'hover-focus':   'Hover / focus states',
    theme:           'Theme (light)',
    workspace:       'Workspace save / export / share (Round 2)',
    'proxy-pool':    'Proxy pools (Round 2)',
    'new-health':    'New / updated status & health visuals (Round 2)',
    'close-up':      'Dense-area close-ups',
  }
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  let md = `# Panoptly — UX review screenshots (Round 2)\n\n`
  md += `Captured by \`tests/e2e/ux-screens-round2.spec.ts\` (extends the Round 1 spec; ALL\n`
  md += `states are re-shot from the post-redesign build). The offline IP-echo stub returns a\n`
  md += `fixed \`203.0.113.7 · San Francisco\`; proxy-failure states are produced by pushing the\n`
  md += `production \`cell:proxy-verified\` IPC from main; the crashed-cell state is injected via\n`
  md += `\`grid:state-update\`; the MissingCredsDialog is triggered via \`proxy:missing-creds-push\`.\n\n`
  md += `> **Capture scope:** live-cell BODIES read blank. Native \`WebContentsView\` page\n`
  md += `> content is composited above the renderer by the OS and is *not* captured by a\n`
  md += `> renderer screenshot. Everything under review here — toolbar, view bar, table, rail,\n`
  md += `> inspector, dialogs, per-cell chrome strip, status dots, IP badges, mirror rings — is\n`
  md += `> renderer DOM and renders faithfully.\n\n`
  md += `Window: ${WIN_W}×${WIN_H}, animations disabled for stable frames.\n\n`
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
