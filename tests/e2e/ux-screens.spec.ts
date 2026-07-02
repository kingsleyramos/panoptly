/**
 * UX-review screenshot capture (not an assertion suite).
 *
 * Reuses the E2E harness — the offline `servers.ts` doubles (IP-echo stub +
 * tagging proxy + content server), the documented Electron launch quirks
 * (ELECTRON_RUN_AS_NODE strip, dist/electron.exe, PANOPTLY_USER_DATA isolation)
 * and the CDP cell connection — to drive the app through every notable UI state
 * and save a high-resolution PNG of each to a local scratch dir, plus a manifest.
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
 * is intended: the UX under review is Panoptly's own chrome (toolbar, config
 * panel, popovers, dialogs, per-cell chrome strip, status dots, badges, rings),
 * all renderer DOM, which captures faithfully.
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
const advancedToggle = (w: Page): Locator => toolbar(w).getByTestId('advanced-toggle')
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
  test.setTimeout(420000)
  const h = await launch({ seedOnboarding: true })
  const { win, app } = h
  try {
    await installVerifySink(win)
    const ok = await startTaggingProxy('ok')

    // Seeded boot opens with the Advanced panel already open (uiState default).
    await proxyTable(win).waitFor({ state: 'visible' })

    // -- Advanced panel open (default open, empty 2×3 grid) --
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

    // -- Proxies popover (launch bar) --
    await toolbar(win).locator('button:has-text("Proxies")').click()
    await win.locator('.fui-PopoverSurface textarea').first().waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Proxies popover (launch bar)',
      file: 'happy-03-proxies-popover.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "Proxies" in the launch bar',
      clicks: 1,
      reachedBy: 'Visible button ("Proxies", row 2) → popover with a one-proxy-per-line textarea.',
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

    // -- Settings dialog (via Edit menu) --
    await toolbar(win).getByRole('button', { name: 'Settings' }).click()
    await win.getByRole('dialog').waitFor({ state: 'visible' })
    await win.waitForTimeout(200)
    await shot(win, {
      state: 'Settings dialog (General tab)',
      file: 'happy-05-settings-general.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "Edit" menu → click "Settings…"',
      clicks: 2,
      reachedBy: 'Menu bar ▸ Edit ▸ Settings… (also a gear button in the toolbar actions, and Ctrl+,).',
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
    await win.keyboard.press('Escape')

    // -- File menu --
    await toolbar(win).getByRole('button', { name: 'File', exact: true }).click()
    await win.getByRole('menuitem', { name: /New session/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'File menu open',
      file: 'happy-07-file-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "File" menu',
      clicks: 1,
      reachedBy: 'Menu bar ▸ File (New session, Workspaces, Save, Save As…, Export Workspace…, Open Workspace…, Export Results…, Quit).',
    })
    await win.keyboard.press('Escape')

    // -- View menu --
    await toolbar(win).getByRole('button', { name: 'View', exact: true }).click()
    // View on/off toggles carry role="menuitemcheckbox", not "menuitem".
    // "Cell Browser Bars" renamed to "Cell headers" (it toggles the whole chrome strip, not just a URL bar).
    await win.getByRole('menuitemcheckbox', { name: /Cell headers/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'View menu open',
      file: 'happy-08-view-menu.png',
      group: 'happy-path',
      clickPath: 'Launch app → click "View" menu',
      clicks: 1,
      reachedBy: 'Menu bar ▸ View (Proxy Labels, Cell Browser Bars, Table columns submenu, theme toggle, Fullscreen).',
    })
    await win.keyboard.press('Escape')

    // -- grid at 1×1 (single full-window cell) --
    // Captured before the multi-cell launch: with 0 cells live, shrinking to 1×1
    // parks nothing, so the single cell is shown clean (no parked-tray dock).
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

    // -- live 3×4 grid --
    await setGrid(win, 3, 4)
    await win.waitForTimeout(300)
    const slots = Array.from({ length: 12 }, (_, i) => i)
    await launchLive(h, ok, slots, slots.map((s) => `cell${s}`))
    await expect.poll(() => verifiedCount(win), { timeout: 25000 }).toBeGreaterThanOrEqual(6)
    await win.waitForTimeout(1000)
    await shot(win, {
      state: 'Live 3×4 grid (12 cells, verified proxies)',
      file: 'happy-09-live-grid-3x4.png',
      group: 'happy-path',
      clickPath: 'Launch app → set grid 3×4 (Grid menu / popover) → enter URL + proxies → Launch',
      clicks: 3,
      reachedBy: 'Primary "Launch" button (or per-cell +). Each cell shows its chrome strip + verified IP badge (203.0.113.7 · San Francisco).',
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
        reachedBy: 'Top strip of a live cell (back/fwd/reload · status dot · URL · IP badge · mute · ⋯ · close).',
      })
    }

    // -- cell chrome menus (solo the cell so the strip is wide & legible) --
    await win.evaluate(() => window.panoptly.cell.solo(0))
    await win.waitForTimeout(500)
    const soloTile = win.locator('[data-testid="cell-tile"][data-slot="0"]')

    await soloTile.locator('button[title*="Reload"]').first().click({ button: 'right' })
    await win.getByRole('menuitem', { name: 'Reload', exact: true }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Cell chrome — reload / relaunch menu open',
      file: 'happy-10-cell-reload-menu.png',
      group: 'happy-path',
      clickPath: 'Live grid → right-click the reload button in a cell\'s chrome (left-click just reloads)',
      clicks: 1,
      reachedBy: 'Split control: right-click (or the menu trigger) on the reload button. Holds BOTH reload modes (normal/hard/clear) and relaunch (fresh/reuse session).',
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
      clickPath: 'Live grid → click the "More actions" (⋯) button in a cell\'s chrome (or right-click the chrome strip)',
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
    await win.evaluate(() => window.panoptly.cell.solo(null))
    await win.waitForTimeout(400)

    // -- Mirror / Co-pilot mode (leader + followers) --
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
      reachedBy: 'Toolbar toggle (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER" pill; followers = dashed ring + "Lead" button. Back/Forward broadcast buttons appear beside the toggle.',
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
      reachedBy: 'No affordance — status is pushed by the verifier. Failed cells get a red chrome strip + a shield-prohibited badge; the IP/geo text is replaced by the error label.',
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

    // -- failure shown in the config table --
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
      reachedBy: 'Advanced table "Proxy" column shows "Auth failed" / "Timed out" (red); hover gives the detail. Mirrors the grid chrome exactly.',
    })

    // -- Close All two-click confirmation --
    const closeAll = win.getByRole('button', { name: 'Close All' }).first()
    await closeAll.click() // first click ARMS the confirmation (does NOT close)
    await win.getByRole('button', { name: /Confirm Close/i }).waitFor({ state: 'visible' })
    await shot(win, {
      state: 'Close All — two-click confirmation (armed)',
      file: 'fail-04-close-all-confirm.png',
      group: 'failure-edge',
      clickPath: 'Open Advanced panel → click "Close All" once (arms it) — a second click actually closes',
      clicks: 1,
      reachedBy: 'Advanced toolbar button. The first click flips it to a primary "Confirm Close" (warning icon); blurring or a 2nd click resolves it.',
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
    // Dismiss the armed confirmation without closing — blur it by focusing a
    // neutral input. (Avoid clicking the table's "#" header, which toggles sort.)
    await toolbar(win).locator('input').first().click().catch(() => {})
    await win.waitForTimeout(200)

    // -- empty / no-results (verified ∩ empty = ∅) --
    // Free two slots so the "empty" browser-status option exists, then combine
    // a "verified" proxy filter with an "empty" browser filter (disjoint sets).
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
      reachedBy: 'Two filter dropdowns in the Advanced toolbar. Header shows "N of M slots" (brand colour) with a "clear" affordance; table body empty.',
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
      reachedBy: 'Hover-only. The hovered row gets a brand background + outline; the matching grid cell simultaneously gets a brand ring + shadow (IPC hover sync).',
    })

    // -- malformed proxy lines flagged --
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
    await win.keyboard.press('Escape') // close the import popover so the inline-red table is visible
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

    // -- parked tray (shrink the grid so excess live cells park) --
    await setAdvanced(win, false)
    await setGrid(win, 1, 2)
    await win.waitForTimeout(800)
    await win.getByText(/parked cell/i).first().waitFor({ state: 'visible' }).catch(() => {})
    await neutralize(win)
    await shot(win, {
      state: 'Parked tray dock (cells parked by shrinking the grid)',
      file: 'happy-13-parked-dock.png',
      group: 'happy-path',
      clickPath: 'Live grid → shrink the grid (Grid menu/popover or Tabs spinner) so live cells exceed the slots',
      clicks: 1,
      reachedBy: 'Auto-appears as a bottom dock (MessageBar) when cells are parked (sessions preserved/dormant). "Manage" opens the drawer.',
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

    // -- slot table at 5×6 (tall panel via persisted height + reload) --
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
// 3) THEME — key states in light theme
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

    await toolbar(win).getByRole('button', { name: 'Settings' }).click()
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
  md += `> Everything under review here — toolbar, config panel, popovers, dialogs, per-cell chrome\n`
  md += `> strip, status dots, IP badges, mirror rings — is renderer DOM and renders faithfully.\n\n`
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
