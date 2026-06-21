/**
 * UX-review screenshot capture — Round 2 (post-fix full re-capture).
 *
 * Based on ux-screens.spec.ts (Round 1). ALL states are re-shot from the
 * current build so every PNG reflects the post-fix UI; Round 1 images are
 * archived and NOT reused.
 *
 * New states added over Round 1:
 *   — Workspace Export / Share submenu (3 selective-export presets)
 *   — Workspaces submenu: empty state and with a saved workspace
 *   — Proxies popover: ProxyPoolBar (Load/Save/Test/Import/Export controls)
 *   — ProxyPoolBar: Save-as name-row expanded; Export-file submenu (txt/csv)
 *   — Crashed-cell chrome (inline "Relaunch" button)
 *   — Network/DNS failure chrome ("Unreachable" label — new errorType)
 *   — In-chrome per-cell re-verify button (shield-checkmark beside IP badge)
 *   — Separated browser-live dot + proxy-verified badge close-up
 *   — Proxy-health count badge in toolbar status row ("N proxy-dead")
 *   — Always-visible bulk cluster (Mute-all + Throttle in row 1)
 *   — Settings → Verification tab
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
 * own chrome (toolbar, config panel, popovers, dialogs, per-cell chrome strip,
 * status dots, badges, rings) is renderer DOM and renders faithfully.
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
const advancedToggle = (w: Page): Locator => toolbar(w).locator('button:has-text("Advanced")')
const tableRows = (w: Page): Locator => w.locator('[aria-label="Proxy slots"] tbody tr')
const proxyTable = (w: Page): Locator => w.locator('[aria-label="Proxy slots"]')

async function setAdvanced(w: Page, open: boolean): Promise<void> {
  const isOpen = (await proxyTable(w).count()) > 0 && (await proxyTable(w).isVisible().catch(() => false))
  if (isOpen !== open) {
    await advancedToggle(w).click()
    if (open) await proxyTable(w).waitFor({ state: 'visible' })
    else await proxyTable(w).waitFor({ state: 'detached' }).catch(() => {})
  }
  await w.waitForTimeout(200)
}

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
// 1) ONBOARDING — genuine first launch (no onboardingSeen seed)
// ───────────────────────────────────────────────────────────────────────────
test('onboarding (fresh userData)', async () => {
  test.setTimeout(120000)
  const h = await launch({ seedOnboarding: false })
  try {
    const starter = h.win.getByRole('dialog')
    await starter.waitFor({ state: 'visible' })
    await h.win.getByText('Welcome to Panoptly').waitFor()
    await shot(h.win, {
      state: 'First-run StarterDialog',
      file: 'onboarding-01-starter-dialog.png',
      group: 'onboarding',
      clickPath: 'Launch app (genuine first run)',
      clicks: 0,
      reachedBy: 'Auto-opens on first launch (no affordance to trigger); re-summonable later via File ▸ New session…',
      note: 'Three on-ramps (Same URL × tabs / A list of URLs / Advanced). The per-cell Advanced table is intentionally collapsed behind this.',
    })
    await crop(h.win, h.win.locator('.fui-DialogSurface').first(), {
      state: 'StarterDialog — on-ramp cards (close-up)',
      file: 'onboarding-01b-starter-cards-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (genuine first run)',
      clicks: 0,
      reachedBy: 'Auto-opens on first launch.',
    })

    await h.win.getByRole('button', { name: 'Start blank' }).click()
    await starter.waitFor({ state: 'detached' }).catch(() => {})
    await h.win.waitForTimeout(400)
    await shot(h.win, {
      state: 'Default state after onboarding (advanced panel gated OFF)',
      file: 'onboarding-02-default-collapsed.png',
      group: 'onboarding',
      clickPath: 'First run → StarterDialog → click "Start blank"',
      clicks: 1,
      reachedBy: 'Visible button ("Start blank"). New users land on the simple URL-first launch bar; the per-cell "Advanced" table stays collapsed.',
      note: 'Contrast with happy-path config-panel-open: the "Advanced" toggle (right of the launch bar) reveals the gated table.',
    })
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

    await proxyTable(win).waitFor({ state: 'visible' })

    // -- config panel open (default open, empty 2×3 grid) --
    await shot(win, {
      state: 'Config (Advanced) panel open — empty grid',
      file: 'happy-01-config-panel-open.png',
      group: 'happy-path',
      clickPath: 'Launch app (seeded) — the Advanced panel is open by default for returning users',
      clicks: 0,
      reachedBy: 'Default-open for a returning user; toggled by the "Advanced" button right of the launch bar.',
    })
    await crop(win, { x: 0, y: 80, width: WIN_W, height: 64 }, {
      state: 'Config toolbar — imports / filters / batch actions (close-up)',
      file: 'happy-01b-config-toolbar-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (seeded)',
      clicks: 0,
      reachedBy: 'Top strip of the Advanced panel.',
    })

    // -- empty grid (advanced OFF) --
    await setAdvanced(win, false)
    await shot(win, {
      state: 'Empty grid (advanced collapsed)',
      file: 'happy-02-empty-grid.png',
      group: 'happy-path',
      clickPath: 'Launch app (seeded) → click "Advanced" to collapse the panel',
      clicks: 1,
      reachedBy: 'Visible toggle ("Advanced"). The first empty slot shows an onboarding hint + a per-cell Launch (+) affordance.',
    })
    await crop(win, win.locator('[data-testid="cell-tile"][data-slot="0"]'), {
      state: 'Empty cell tile — launch (+) affordance & hint (close-up)',
      file: 'happy-02b-empty-cell-closeup.png',
      group: 'close-up',
      clickPath: 'Launch app (seeded) → collapse Advanced',
      clicks: 1,
      reachedBy: 'First empty slot.',
    })

    // -- Proxies popover (launch bar) —  now includes ProxyPoolBar controls --
    await toolbar(win).locator('button:has-text("Proxies")').click()
    await win.locator('.fui-PopoverSurface textarea').first().waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Proxies popover (launch bar)',
      file: 'happy-03-proxies-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "Proxies" in the launch bar',
      clicks: 1,
      reachedBy: 'Visible button ("Proxies", row 2) → popover with a one-proxy-per-line textarea + ProxyPoolBar (Load / Save as / Import file / Export file / Test).',
    })
    await win.keyboard.press('Escape')

    // -- Grid layout & presets popover --
    await toolbar(win).getByRole('button', { name: /Grid layout/i }).click().catch(async () => {
      await toolbar(win).locator('button:has-text("×")').first().click()
    })
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'Grid layout & presets popover',
      file: 'happy-04-grid-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → click the "R×C" grid button in the launch bar',
      clicks: 1,
      reachedBy: 'Visible icon+label button (shows current rows×cols) → popover with rows/cols spinners + named presets.',
    })
    await win.keyboard.press('Escape')

    // -- Settings dialog (General tab) --
    await toolbar(win).getByRole('button', { name: 'Edit', exact: true }).click()
    await win.getByRole('menuitem', { name: /Settings/ }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Settings dialog (General tab)',
      file: 'happy-05-settings-general.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "Edit" menu → click "Settings…"',
      clicks: 2,
      reachedBy: 'Menu bar ▸ Edit ▸ Settings… (also a gear button in the toolbar actions, and Ctrl+,). General tab: default URL, grid size, session mode, concurrency, delay, "Restore last session on startup" toggle.',
    })
    await win.getByRole('tab', { name: /Privacy/i }).click()
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'Settings dialog (Privacy & perf tab)',
      file: 'happy-06-settings-privacy.png',
      group: 'happy-path',
      clickPath: 'Launch app → Edit ▸ Settings… → click "Privacy & perf" tab',
      clicks: 3,
      reachedBy: 'Tab inside the Settings dialog.',
    })
    // NEW: Settings → Verification tab
    await win.getByRole('tab', { name: /Verification/i }).click()
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'Settings dialog (Verification tab)',
      file: 'new-settings-verification.png',
      group: 'new-health',
      clickPath: 'Launch app → Edit ▸ Settings… → click "Verification" tab',
      clicks: 3,
      reachedBy: 'Tab inside the Settings dialog. Shows the IP Echo URL field (endpoint fetched through each cell\'s proxy to detect exit IP). Reset-to-default button.',
    })
    await win.keyboard.press('Escape')

    // -- File menu (now includes Export / Share Workspace + Workspaces submenu) --
    await toolbar(win).getByRole('button', { name: 'File', exact: true }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'File menu open',
      file: 'happy-07-file-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "File" menu',
      clicks: 1,
      reachedBy: 'Menu bar ▸ File. Now shows: New session / Save Workspace (Ctrl+S) / Open Workspace (Ctrl+O) / Export / Share Workspace ▸ (3 presets) / Workspaces ▸ / Export ▸ / Quit.',
    })

    // NEW: Export / Share Workspace submenu (selective-export presets)
    await win.getByRole('menuitem', { name: /Export \/ Share Workspace/i }).hover()
    // Wait for the nested submenu panel to actually appear before shooting
    await win.getByRole('menuitem', { name: /Share-safe/i }).waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'File ▸ Export / Share Workspace submenu — 3 selective-export presets',
      file: 'new-workspace-export-submenu.png',
      group: 'workspace',
      clickPath: 'File menu → hover "Export / Share Workspace"',
      clicks: 1,
      reachedBy: 'File ▸ Export / Share Workspace ▸ reveals: "Share-safe (layout + URLs)" / "Whole setup (layout + URLs + endpoints)" / "Proxies only (reusable endpoint set)". No password ever leaves the machine.',
    })
    await crop(win, win.locator('.fui-MenuPopover').last(), {
      state: 'Export / Share Workspace submenu (close-up)',
      file: 'new-workspace-export-submenu-closeup.png',
      group: 'close-up',
      clickPath: 'File ▸ Export / Share Workspace hover',
      clicks: 1,
      reachedBy: 'Nested submenu. Three presets: share-safe / whole setup / proxies-only.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // -- View menu --
    await toolbar(win).getByRole('button', { name: 'View', exact: true }).click()
    await win.getByRole('menuitem', { name: /Cell Browser Bars/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'View menu open',
      file: 'happy-08-view-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "View" menu',
      clicks: 1,
      reachedBy: 'Menu bar ▸ View (Proxy Labels, Cell Browser Bars, Throttle inactive cells, Table columns submenu, theme toggle, Toggle Fullscreen).',
    })
    await win.keyboard.press('Escape')

    // -- Grid at 1×1 --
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
      clickPath: 'Launch app → set grid 1×1 (Grid ▸ "1×1 Grid" / Ctrl+1) → enter a URL + proxy → Launch',
      clicks: 2,
      reachedBy: 'Grid preset (Ctrl+1) or the grid popover spinners. One cell fills the entire grid area with its chrome strip + verified IP badge.',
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
      clickPath: 'Launch app → set grid 3×4 → enter URL + proxies → Launch',
      clicks: 3,
      reachedBy: 'Primary "Launch" button (or per-cell +). Each cell shows its chrome strip: browser-status dot (distinct shape) + URL bar + proxy-verified IP badge + re-verify button (shield-checkmark) + mute + ⋯ + close.',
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
        reachedBy: 'Top strip of a live cell. Left→right: Back/Fwd/Reload · browser-status dot (shape+color, new #16) · URL bar · IP/geo badge · re-verify (shield-checkmark, new #27) · mute · ⋯ · close.',
      })
    }

    // NEW: Always-visible bulk cluster in toolbar row 1 (Mute-all + Throttle) ---
    // Visible when liveCount > 0; appears between the stats and the action cluster.
    await crop(win, { x: WIN_W - 500, y: 0, width: 400, height: 44 }, {
      state: 'Always-visible bulk cluster — Mute-all + Throttle (close-up)',
      file: 'new-bulk-cluster-closeup.png',
      group: 'new-health',
      clickPath: 'Live grid (any cells running)',
      clicks: 0,
      reachedBy: 'Auto-appears in toolbar row 1 once cells are live (#23 — always-on shortcut for the big-grid workflow). Mute-all toggle (speaker icon) + Throttle-inactive toggle (gauge icon), no menu needed.',
    })

    // NEW: Proxy-dead count badge in toolbar ──────────────────────────────────
    // Inject auth-fail on two cells, then capture the "2 proxy-dead" badge.
    await injectAuthFail(app, 0)
    await injectAuthFail(app, 1)
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'Toolbar status — browser-live vs proxy-dead split (#14 — separate health signals)',
      file: 'new-proxy-dead-count.png',
      group: 'new-health',
      clickPath: 'Live grid → proxy verifications fail (2 cells get auth-fail)',
      clicks: 0,
      reachedBy: 'Injected via cell:proxy-verified IPC. Toolbar row 1 status row shows "N live" (browser count) and "N proxy-dead" (separate danger badge, filled color). Both are tooltipped.',
      note: 'Browser-load and proxy-health are distinct signals: a page can show as live while the proxy is dead. The proxy-dead badge is a separate headline datum (filled color vs tint).',
    })
    await crop(win, { x: 0, y: 0, width: WIN_W, height: 44 }, {
      state: 'Toolbar status badges — live / loading / dead / proxy-dead (close-up)',
      file: 'new-status-badges-closeup.png',
      group: 'close-up',
      clickPath: 'Live grid → proxy failures',
      clicks: 0,
      reachedBy: 'Toolbar row 1 status cluster. Each badge is independently tooltipped.',
    })

    // Reset injected state by re-verifying cell 0 and 1 as ok
    await pushVerified(app, { slotIndex: 0, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
    await pushVerified(app, { slotIndex: 1, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
    await win.waitForTimeout(300)

    // -- Cell chrome menus (solo cell 0 so strip is wide) --
    await win.evaluate(() => window.panoptly.cell.solo(0))
    await win.waitForTimeout(500)
    const soloTile = win.locator('[data-testid="cell-tile"][data-slot="0"]')

    await soloTile.locator('button[title*="Reload"]').first().click({ button: 'right' })
    await win.getByRole('menuitem', { name: 'Reload', exact: true }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Cell chrome — reload / relaunch menu open',
      file: 'happy-10-cell-reload-menu.png',
      group: 'happy-path',
      clickPath: 'Live grid → right-click the reload button in a cell\'s chrome',
      clicks: 1,
      reachedBy: 'Split control: right-click (or the chevron trigger) on the reload button. Holds BOTH reload modes (normal/hard/clear) and relaunch (fresh/reuse session).',
    })
    await crop(win, win.locator('.fui-MenuPopover').first(), {
      state: 'Reload / relaunch menu (close-up)',
      file: 'happy-10b-cell-reload-menu-closeup.png',
      group: 'close-up',
      clickPath: 'Live grid → right-click reload button',
      clicks: 1,
      reachedBy: 'Split control / right-click.',
    })
    await win.keyboard.press('Escape')

    await soloTile.getByRole('button', { name: 'More actions' }).click()
    await win.getByRole('menuitem', { name: /Open DevTools/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Cell chrome — overflow ("More actions") menu open',
      file: 'happy-11-cell-overflow-menu.png',
      group: 'happy-path',
      clickPath: 'Live grid → click the "More actions" (⋯) button in a cell\'s chrome',
      clicks: 1,
      reachedBy: 'Overflow (⋯) button — also opened by right-clicking the chrome strip. Copy proxy/IP, DevTools, expand/solo, per-cell viewport & zoom, relaunch, close.',
    })
    await crop(win, win.locator('.fui-MenuPopover').first(), {
      state: 'Overflow menu (close-up)',
      file: 'happy-11b-cell-overflow-menu-closeup.png',
      group: 'close-up',
      clickPath: 'Live grid → ⋯ overflow',
      clicks: 1,
      reachedBy: 'Overflow (⋯) button.',
    })
    await win.keyboard.press('Escape')

    // NEW: In-chrome re-verify button close-up (verified cell) ────────────────
    {
      const tileBox = await soloTile.boundingBox()
      if (tileBox) {
        // Crop from the right edge of the chrome strip (where IP badge + re-verify + controls live)
        await crop(win, { x: Math.max(0, tileBox.x + tileBox.width - 320), y: Math.max(0, tileBox.y), width: 320, height: 46 }, {
          state: 'In-chrome per-cell re-verify button (shield-checkmark, close-up)',
          file: 'new-reverify-button-closeup.png',
          group: 'new-health',
          clickPath: 'Live cell (verified) → no user action required',
          clicks: 0,
          reachedBy: 'Always-visible shield-checkmark (✓ icon) beside the IP/geo badge (#27). One-click re-verifies THIS cell\'s proxy without relaunching it. Active for any cell that has a proxy configured.',
        })
      }
    }

    // Unsolo
    await win.evaluate(() => window.panoptly.cell.solo(null))
    await win.waitForTimeout(400)

    // -- Mirror mode --
    await win.evaluate(() => window.panoptly.mirror.setMode(true))
    await win.evaluate(() => window.panoptly.mirror.setLeader(0))
    await win.waitForTimeout(500)
    await neutralize(win)
    await shot(win, {
      state: 'Mirror / Co-pilot mode — leader + followers',
      file: 'happy-12-mirror-mode.png',
      group: 'happy-path',
      clickPath: 'Live grid (≥2 cells) → click the Mirror toggle (cursor icon) in the toolbar; click "Lead" on a follower to switch leader',
      clicks: 1,
      reachedBy: 'Toolbar toggle (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER" pill (in chrome flow, not floating). Followers = "Lead" button. Back/Forward broadcast buttons appear beside the toggle.',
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
      reachedBy: 'No affordance — status is pushed by the verifier. Failed cells get a red chrome strip + a shield-prohibited badge. The IP/geo text is replaced by a short error label ("Auth failed" / "Timed out").',
      note: 'Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism.',
    })
    {
      const c1 = await chromeClipFor(win, 1)
      if (c1) await crop(win, c1, {
        state: 'Auth-failed cell chrome — "Auth failed" label + shield-prohibited (close-up)',
        file: 'fail-01b-auth-chrome-closeup.png',
        group: 'close-up',
        clickPath: 'Failed proxy (auth) on cell 1',
        clicks: 0,
        reachedBy: 'Verifier push. Short label "Auth failed" beside the prohibited-shield icon; hover for 3-line actionable tooltip.',
      })
      const c2 = await chromeClipFor(win, 2)
      if (c2) await crop(win, c2, {
        state: 'Timed-out cell chrome — "Timed out" label + shield-prohibited (close-up)',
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
          state: 'Network/DNS error cell — "Unreachable" label (errorType: network)',
          file: 'new-fail-network-grid.png',
          group: 'new-health',
          clickPath: 'Live grid → proxy verification fails with a network error (DNS / connection refused)',
          clicks: 0,
          reachedBy: 'Verifier push with errorType: "network". Distinct label "Unreachable" (vs "Auth failed" for 407, "Timed out" for timeout). Different root cause + fix displayed on hover.',
          note: 'A third distinct proxy-failure label. The detailed tooltip names the specific error code (ERR_NAME_NOT_RESOLVED).',
        })
        await crop(win, c3, {
          state: 'Network-error cell chrome — "Unreachable" label (close-up)',
          file: 'new-fail-network-closeup.png',
          group: 'close-up',
          clickPath: 'Failed proxy (network error) on cell 3',
          clicks: 0,
          reachedBy: 'Verifier push errorType: "network".',
        })
      }
    }

    // NEW: Crashed cell state ──────────────────────────────────────────────────
    // Inject a crashed browser status into cell 4 via grid:state-update.
    await injectCrashed(app, win, 4)
    await win.waitForTimeout(400)
    {
      const c4 = await chromeClipFor(win, 4)
      if (c4) {
        await shot(win, {
          state: 'Crashed-cell chrome — inline Relaunch button (errorType: browser crash)',
          file: 'new-fail-crashed-grid.png',
          group: 'new-health',
          clickPath: 'A cell\'s renderer process crashes (injected via grid:state-update)',
          clicks: 0,
          reachedBy: 'Render-process crash signal (#5). The browser-status dot shows a dismiss-circle (same danger color as "dead"), but ALSO an inline "Relaunch" button appears in the chrome strip — because a crashed cell can\'t use the standard Reload.',
          note: 'Crashed cells cannot reload; the inline Relaunch button (ArrowClockwise icon) is the only recovery path. It launches a fresh WebContentsView preserving the proxy and URL.',
        })
        await crop(win, c4, {
          state: 'Crashed cell chrome — dismiss-circle dot + "Relaunch" button (close-up)',
          file: 'new-fail-crashed-closeup.png',
          group: 'close-up',
          clickPath: 'Cell 4 crash injected',
          clicks: 0,
          reachedBy: 'Grid:state-update push with status: "crashed".',
        })
      }
    }

    // Restore injected states
    await pushVerified(app, { slotIndex: 3, ip: '203.0.113.7', geo: 'San Francisco', dead: false })
    // Note: crashed status reset needs a new grid:state-update; easier to leave it for subsequent steps

    // -- IP badge hover → error detail tooltip --
    await injectAuthFail(app, 1)
    await win.waitForTimeout(200)
    await win.locator('[data-testid="cell-tile"][data-slot="1"]').getByRole('button').nth(3).hover().catch(() => {})
    await win.waitForTimeout(700)
    await shot(win, {
      state: 'IP badge hover — full proxy error detail tooltip',
      file: 'fail-02-ip-badge-error-tooltip.png',
      group: 'hover-focus',
      clickPath: 'Failed proxy → hover the cell\'s IP/geo badge in its chrome strip',
      clicks: 0,
      reachedBy: 'Hover-only (tooltip). The compact "Auth failed" in the strip expands to a 3-line actionable message (cause + fix).',
    })

    // -- failure in config table --
    await setAdvanced(win, true)
    await injectAuthFail(app, 1)
    await injectTimeout(app, 2)
    await win.waitForTimeout(300)
    await neutralize(win)
    await shot(win, {
      state: 'Failure — proxy status column in the config table',
      file: 'fail-03-proxy-status-table.png',
      group: 'failure-edge',
      clickPath: 'Open Advanced panel → proxy status column reflects the same auth/timeout failures',
      clicks: 1,
      reachedBy: 'Advanced table "Proxy" column shows "Auth failed" / "Timed out" (red); hover gives the 3-line detail. Mirrors the grid chrome exactly.',
    })

    // -- Close All two-click confirmation --
    const closeAll = win.getByRole('button', { name: 'Close All' }).first()
    await closeAll.click()
    await win.getByRole('button', { name: /Confirm Close/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Close All — two-click confirmation (armed)',
      file: 'fail-04-close-all-confirm.png',
      group: 'failure-edge',
      clickPath: 'Open Advanced panel → click "Close All" once (arms it)',
      clicks: 1,
      reachedBy: 'Advanced toolbar button. The first click flips it to "Confirm Close (N)" in danger tokens (red background, not blue); blurring or a 2nd click resolves it.',
    })
    {
      const cb = await win.getByRole('button', { name: /Confirm Close/i }).boundingBox()
      if (cb) await crop(win, { x: cb.x - 10, y: cb.y - 10, width: cb.width + 20, height: cb.height + 20 }, {
        state: 'Close All confirm button (close-up)',
        file: 'fail-04b-close-all-confirm-closeup.png',
        group: 'close-up',
        clickPath: 'Advanced ▸ Close All (1st click)',
        clicks: 1,
        reachedBy: 'Advanced toolbar button.',
      })
    }
    await toolbar(win).locator('input').first().click().catch(() => {})
    await win.waitForTimeout(200)

    // -- empty / no-results (filtered-to-zero) --
    await win.evaluate(() => { window.panoptly.cell.close(10); window.panoptly.cell.close(11) })
    await win.waitForTimeout(500)
    await win.getByRole('button', { name: /Proxy Status/i }).first().click()
    await win.getByRole('menuitemcheckbox', { name: /^verified$/i }).first().click()
    await win.keyboard.press('Escape')
    await win.getByRole('button', { name: /^Browser$/i }).first().click()
    await win.getByRole('menuitemcheckbox', { name: /^empty$/i }).first().click()
    await win.keyboard.press('Escape')
    await win.waitForTimeout(400)
    await neutralize(win)
    await shot(win, {
      state: 'Empty / no-results — filtered table with zero matches',
      file: 'edge-05-table-no-results.png',
      group: 'failure-edge',
      clickPath: 'Advanced ▸ filter "Proxy Status" → verified, then filter "Browser" → empty (disjoint sets)',
      clicks: 4,
      reachedBy: 'Two filter dropdowns in the Advanced toolbar. Header shows "N of M slots" (brand colour) with a "clear" affordance; table body is empty.',
    })
    await win.getByRole('button', { name: /^clear$/i }).click().catch(() => {})
    await win.waitForTimeout(300)

    // -- table-row → cell hover glow --
    await tableRows(win).nth(0).hover()
    await win.waitForTimeout(400)
    await shot(win, {
      state: 'Hover — table row → cell highlight sync (glow)',
      file: 'hover-06-row-to-cell-glow.png',
      group: 'hover-focus',
      clickPath: 'Open Advanced panel → hover a table row',
      clicks: 0,
      reachedBy: 'Hover-only. The hovered row gets a brand background + outline; the matching grid cell simultaneously gets a brand ring + shadow.',
    })

    // -- malformed proxy lines --
    await win.getByRole('button', { name: 'Proxies' }).last().click()
    const importArea = win.locator('.fui-PopoverSurface textarea').first()
    await importArea.waitFor({ state: 'visible' })
    await importArea.fill('not-a-proxy\nbad-line-two\ngarbage@@@\njust some words')
    await win.getByRole('button', { name: /^Test$/ }).click().catch(() => {})
    await win.waitForTimeout(1500)
    await shot(win, {
      state: 'Malformed proxy lines flagged in the import box (Test results)',
      file: 'fail-07-import-malformed-test.png',
      group: 'failure-edge',
      clickPath: 'Advanced ▸ "Proxies" import → paste malformed lines → click "Test"',
      clicks: 2,
      reachedBy: 'Behind the Advanced ▸ Proxies import popover. Each line gets ✓/✗ with a reason; malformed lines flag as ✗ in the results panel.',
    })
    await win.getByRole('button', { name: /Apply to Table/i }).click().catch(() => {})
    await win.keyboard.press('Escape')
    await win.waitForTimeout(400)
    await neutralize(win)
    await shot(win, {
      state: 'Malformed proxy lines flagged inline in the table',
      file: 'fail-07b-table-invalid-proxies.png',
      group: 'failure-edge',
      clickPath: 'Advanced ▸ Proxies import → "Apply to Table"',
      clicks: 1,
      reachedBy: 'Invalid proxy inputs turn red with an "Invalid proxy format" tooltip; the toolbar shows a ✓/✗ valid/invalid count.',
    })

    // -- parked tray --
    await setAdvanced(win, false)
    await setGrid(win, 1, 2)
    await win.waitForTimeout(800)
    await win.getByText(/parked cell/i).first().waitFor({ state: 'visible' }).catch(() => {})
    await neutralize(win)
    await shot(win, {
      state: 'Parked tray dock (cells parked by shrinking the grid)',
      file: 'happy-13-parked-dock.png',
      group: 'happy-path',
      clickPath: 'Live grid → shrink the grid so live cells exceed the slots',
      clicks: 1,
      reachedBy: 'Auto-appears as a bottom dock (MessageBar) when cells are parked. "Manage" opens the drawer.',
    })
    await win.getByRole('button', { name: /Manage/i }).click()
    await win.getByText(/Parked cells \(/i).first().waitFor({ state: 'visible' }).catch(() => {})
    await win.waitForTimeout(400)
    await shot(win, {
      state: 'Parked cells management drawer',
      file: 'happy-14-parked-drawer.png',
      group: 'happy-path',
      clickPath: 'Parked dock → click "Manage"',
      clicks: 1,
      reachedBy: 'Visible "Manage" button on the dock. Drawer lists slot / partition / last URL / session badge with Remount + Destroy per row.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(400)

    // -- slot table at 5×6 --
    await setGrid(win, 5, 6)
    await win.waitForTimeout(400)
    await win.evaluate(() => {
      localStorage.setItem('panoptly.panelHeight', '620')
      localStorage.setItem('panoptly.panelOpen', 'true')
    })
    await win.reload()
    await awaitReady(win)
    await proxyTable(win).waitFor({ state: 'visible' })
    await win.waitForTimeout(600)
    await neutralize(win)
    await shot(win, {
      state: 'Slot table at 5×6 (30 slots, bulk)',
      file: 'happy-15-slot-table-5x6.png',
      group: 'happy-path',
      clickPath: 'Set grid to 5×6 (Grid ▸ "5×6 Grid (bulk)" / Ctrl+6) → open Advanced panel → drag the panel taller',
      clicks: 2,
      reachedBy: 'Grid preset + Advanced toggle; the panel height is drag-resizable. Sticky header, sortable / filterable / reorderable columns.',
    })
    const stb = await proxyTable(win).boundingBox()
    await crop(win, stb ? { x: Math.max(0, stb.x), y: Math.max(0, stb.y - 2), width: stb.width, height: 330 } : { x: 0, y: 140, width: WIN_W, height: 330 }, {
      state: 'Slot table — header + rows (close-up)',
      file: 'happy-15b-slot-table-closeup.png',
      group: 'close-up',
      clickPath: 'Slot table at 5×6',
      clicks: 2,
      reachedBy: 'Advanced panel.',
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
    await proxyTable(win).waitFor({ state: 'visible' })

    // ── Seed a named workspace ──────────────────────────────────────────────
    // Launch a small grid so the workspace snapshot is non-trivial.
    await setGrid(win, 2, 3)
    await win.waitForTimeout(300)
    await launchBatch(win, [
      { slotIndex: 0, proxyLine: ok.hostPort, url: `${h.content.url}ws-a` },
      { slotIndex: 1, proxyLine: ok.hostPort, url: `${h.content.url}ws-b` },
    ])
    await expect.poll(() => liveCount(win), { timeout: 20000 }).toBeGreaterThanOrEqual(2)
    // Save a named workspace so the submenu shows it
    await win.evaluate(async () => {
      const snap = await window.panoptly.session.snapshot()
      await window.panoptly.workspace.save('My Project', snap)
    })
    await win.waitForTimeout(300)

    // -- Workspaces submenu — with a saved workspace listed ──────────────────
    await toolbar(win).getByRole('button', { name: 'File', exact: true }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.getByRole('menuitem', { name: /Workspaces/i }).first().hover()
    // Wait for the nested submenu panel to actually appear before shooting
    await win.locator('.fui-MenuPopover').nth(1).waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'File ▸ Workspaces submenu — saved workspace listed',
      file: 'new-workspaces-submenu-saved.png',
      group: 'workspace',
      clickPath: 'File → hover "Workspaces" (after saving a workspace via the name input)',
      clicks: 1,
      reachedBy: 'File ▸ Workspaces ▸. Saved workspaces appear as menu items (click to restore, secondary content shows cell count). Below: Delete… submenu + Save-current-as input + Save button.',
    })
    await crop(win, win.locator('.fui-MenuPopover').last(), {
      state: 'Workspaces submenu with saved workspace (close-up)',
      file: 'new-workspaces-submenu-saved-closeup.png',
      group: 'close-up',
      clickPath: 'File ▸ Workspaces hover (workspace saved)',
      clicks: 1,
      reachedBy: 'Nested submenu.',
    })
    // Close the Workspaces submenu, then close the File menu (two Escapes)
    await win.keyboard.press('Escape')
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // -- Workspaces submenu — empty state (delete the one we saved) ──────────
    await win.evaluate(async () => {
      const list = await window.panoptly.workspace.list()
      for (const w of list) await window.panoptly.workspace.delete(w.id)
    })
    await win.waitForTimeout(200)
    // Confirm the menu is fully closed before re-opening
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {})
    await toolbar(win).getByRole('button', { name: 'File', exact: true }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await win.getByRole('menuitem', { name: /Workspaces/i }).first().hover()
    // Wait for the nested submenu panel to actually appear
    await win.locator('.fui-MenuPopover').nth(1).waitFor({ state: 'visible', timeout: 5000 }).catch(() => {})
    await win.waitForTimeout(150)
    await shot(win, {
      state: 'File ▸ Workspaces submenu — empty state (no saved workspaces)',
      file: 'new-workspaces-submenu-empty.png',
      group: 'workspace',
      clickPath: 'File → hover "Workspaces" (no workspaces saved)',
      clicks: 1,
      reachedBy: 'File ▸ Workspaces ▸. Empty state: "No saved workspaces" placeholder. Save-current-as input + Save button always visible below the divider.',
    })
    await crop(win, win.locator('.fui-MenuPopover').last(), {
      state: 'Workspaces submenu empty state (close-up)',
      file: 'new-workspaces-submenu-empty-closeup.png',
      group: 'close-up',
      clickPath: 'File ▸ Workspaces hover (no workspaces)',
      clicks: 1,
      reachedBy: 'Nested submenu.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // ── ProxyPoolBar flow ─────────────────────────────────────────────────────
    // Open the Proxies popover in the launch bar (row 2).
    // The ProxyPoolBar is the bottom section with Load/Save/Import/Export/Test.
    await setAdvanced(win, false)
    await win.waitForTimeout(200)
    await toolbar(win).locator('button:has-text("Proxies")').click()
    const proxyPopover = win.locator('.fui-PopoverSurface').first()
    await proxyPopover.waitFor({ state: 'visible' })
    await win.waitForTimeout(300)
    await shot(win, {
      state: 'Proxies popover with ProxyPoolBar — empty (no saved pools, no text)',
      file: 'new-proxy-pool-bar-empty.png',
      group: 'proxy-pool',
      clickPath: 'Advanced collapsed → click "Proxies" button in the launch bar (row 2)',
      clicks: 1,
      reachedBy: 'Proxies popover. Top section: textarea for proxy lines. Bottom section: ProxyPoolBar with "Pools:" label + "Load" dropdown + "Save as…" + "Import file…" + "Export file ▸" + "Test" button. Load/Save/Export are disabled until text is entered.',
    })

    // Type proxies so the Save / Export / Test controls become active
    const textarea = proxyPopover.locator('textarea').first()
    await textarea.fill(`${ok.hostPort}\n${ok.hostPort}`)
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Proxies popover with ProxyPoolBar — proxy text entered (controls enabled)',
      file: 'new-proxy-pool-bar-filled.png',
      group: 'proxy-pool',
      clickPath: 'Proxies popover → type proxy lines',
      clicks: 1,
      reachedBy: 'Proxies popover. With proxy lines entered, "Save as…", "Export file" and "Test" become active (not disabled). "Load" stays disabled until a pool is saved.',
    })

    // Expand the Save-as name row
    await proxyPopover.getByRole('button', { name: /Save as/i }).click()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'ProxyPoolBar — Save-as name row expanded',
      file: 'new-proxy-pool-save-row.png',
      group: 'proxy-pool',
      clickPath: 'Proxies popover → click "Save as…"',
      clicks: 2,
      reachedBy: 'Clicking "Save as…" expands an inline name input + "Save N" primary button below the bar. Press Enter or click Save to persist to userData/proxy-pools.json (keychain-redacted).',
    })
    await crop(win, proxyPopover, {
      state: 'ProxyPoolBar Save-as row (close-up)',
      file: 'new-proxy-pool-save-row-closeup.png',
      group: 'close-up',
      clickPath: 'Proxies popover → "Save as…"',
      clicks: 2,
      reachedBy: 'The save row.',
    })

    // Name and save a pool so the Load menu shows it
    const saveInput = proxyPopover.locator('input[placeholder*="Pool name"]')
    await saveInput.fill('US Proxies')
    await proxyPopover.getByRole('button', { name: /^Save \d/ }).click()
    await win.waitForTimeout(500)

    // Now open the Load menu to show the saved pool
    await proxyPopover.getByRole('button', { name: /^Load/i }).click()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'ProxyPoolBar — Load pool menu with saved pool',
      file: 'new-proxy-pool-load-menu.png',
      group: 'proxy-pool',
      clickPath: 'Proxies popover → save a pool → click "Load (1)"',
      clicks: 3,
      reachedBy: 'Load dropdown shows named pool items (click to load the proxy lines into the textarea). Secondary content shows proxy count. "Delete a pool…" submenu at the bottom.',
    })
    await win.keyboard.press('Escape')
    await win.waitForTimeout(200)

    // Open the Export file submenu (endpoints-only vs include layout)
    await proxyPopover.locator('button:has-text("Export file")').click()
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'ProxyPoolBar — Export file submenu (txt / csv)',
      file: 'new-proxy-pool-export-menu.png',
      group: 'proxy-pool',
      clickPath: 'Proxies popover (with proxy text) → click "Export file ▸"',
      clicks: 2,
      reachedBy: 'Menu opens below the Export button with two items: "Export as .txt" (one proxy per line, plain text) and "Export as .csv" (same + header row, text/csv type). File downloaded immediately — no dialog.',
    })
    await crop(win, win.locator('.fui-MenuPopover').last(), {
      state: 'Export file submenu (close-up)',
      file: 'new-proxy-pool-export-menu-closeup.png',
      group: 'close-up',
      clickPath: 'Proxies popover → Export file menu',
      clicks: 2,
      reachedBy: 'The export format picker.',
    })
    await win.keyboard.press('Escape')
    await win.keyboard.press('Escape')
    await win.waitForTimeout(300)

    // ── MissingCredsDialog ─────────────────────────────────────────────────
    // Triggered via the production proxy:missing-creds-push IPC event,
    // exactly as main sends it after opening a shared workspace whose proxy
    // passwords aren't stored on this machine.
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
      clickPath: 'File ▸ Open Workspace… → select a shared workspace file that carries proxy endpoints but no passwords',
      clicks: 2,
      reachedBy: 'Auto-shown when a workspace open (or restore) leaves proxies without a stored password. Each proxy host:user pair gets an inline password input. "Skip" leaves cells parked; "Save passwords" stores each in the OS keychain.',
      note: 'Injected via proxy:missing-creds-push (the production IPC event main sends after a workspace restore). Passwords are stored in the OS keychain, never in the workspace file (proxy endpoints only travel in the file).',
    })
    await crop(win, win.locator('.fui-DialogSurface').first(), {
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
    await toolbar(win).getByRole('button', { name: 'View', exact: true }).click()
    await win.getByRole('menuitem', { name: /Switch to light theme/i }).click()
    await win.waitForTimeout(500)
    await win.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' })

    await proxyTable(win).waitFor({ state: 'visible' })
    await neutralize(win)
    await shot(win, {
      state: 'Config panel open — light theme',
      file: 'theme-01-config-panel-light.png',
      group: 'theme',
      clickPath: 'Launch app → View ▸ "Switch to light theme"',
      clicks: 2,
      reachedBy: 'Menu bar ▸ View ▸ theme toggle (persisted in localStorage; default theme is dark).',
    })

    await setAdvanced(win, false)
    await neutralize(win)
    await shot(win, {
      state: 'Empty grid — light theme',
      file: 'theme-02-empty-grid-light.png',
      group: 'theme',
      clickPath: 'Launch app → View ▸ Switch to light theme → collapse Advanced',
      clicks: 3,
      reachedBy: 'Theme toggle + "Advanced" toggle.',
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
      clicks: 4,
      reachedBy: 'Launch button.',
      note: 'Cell bodies blank (native views not captured) — see manifest header.',
    })

    await toolbar(win).getByRole('button', { name: 'Edit', exact: true }).click()
    await win.getByRole('menuitem', { name: /Settings/ }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Settings dialog — light theme',
      file: 'theme-04-settings-light.png',
      group: 'theme',
      clickPath: 'Light theme → Edit ▸ Settings…',
      clicks: 4,
      reachedBy: 'Menu bar ▸ Edit ▸ Settings…',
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
    'proxy-pool':    'Proxy pool save / export / import (Round 2)',
    'new-health':    'New / updated status & health visuals (Round 2)',
    'close-up':      'Dense-area close-ups',
  }
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  let md = `# Panoptly — UX review screenshots (Round 2)\n\n`
  md += `Captured by \`tests/e2e/ux-screens-round2.spec.ts\` (extends the Round 1 spec; ALL\n`
  md += `states are re-shot from the post-fix build — Round 1 images are archived and not\n`
  md += `reused). The offline IP-echo stub returns a fixed \`203.0.113.7 · San Francisco\`;\n`
  md += `proxy-failure states are produced by pushing the production \`cell:proxy-verified\`\n`
  md += `IPC from main; the crashed-cell state is injected via \`grid:state-update\`; the\n`
  md += `MissingCredsDialog is triggered via \`proxy:missing-creds-push\`.\n\n`
  md += `> **Capture scope:** live-cell BODIES read blank. Native \`WebContentsView\` page\n`
  md += `> content is composited above the renderer by the OS and is *not* captured by a\n`
  md += `> renderer screenshot. Everything under review here — toolbar, config panel, popovers,\n`
  md += `> dialogs, per-cell chrome strip, status dots, IP badges, mirror rings — is renderer\n`
  md += `> DOM and renders faithfully.\n\n`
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
