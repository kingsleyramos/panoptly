import { expect, type Page, type ElectronApplication } from '@playwright/test'
import { networkInterfaces } from 'node:os'

/**
 * Shared helpers for the Track-A specs. Two driving surfaces, mirroring how the
 * app itself works:
 *   • the renderer DOM (config table inputs, "Launch / Navigate All") via
 *     `mainWindow` — for the scenarios that are *about* a UI control;
 *   • `window.panoptly.*` over IPC via `mainWindow.evaluate` — the exact bridge
 *     the renderer calls, used for setup-heavy launches and for main-process
 *     actions with no clean DOM hook (snapshot/restore, grid resize, remount).
 * Per-cell assertions always read the real WebContentsView Pages over CDP.
 */

const TABLE = '[aria-label="Proxy slots"]'

/** The proxy <input> for config-table slot `i` (rows are slot-ordered by default). */
export function rowProxyInput(mainWindow: Page, i: number) {
  return mainWindow.locator(`${TABLE} tbody tr`).nth(i).getByPlaceholder('host:port')
}

/** The URL <input> for config-table slot `i`. */
export function rowUrlInput(mainWindow: Page, i: number) {
  return mainWindow.locator(`${TABLE} tbody tr`).nth(i).getByPlaceholder('https://')
}

/** The advanced-table "Apply All" button (its label in the config toolbar).
 *  `exact` disambiguates it from the always-visible toolbar Launch button, whose
 *  accessible name is the longer "Launch all cells from the URL bar". */
export function applyAllButton(mainWindow: Page) {
  return mainWindow.getByRole('button', { name: 'Launch all', exact: true })
}

// ── Table-view per-cell edits (the redesign's replacement for the old config
//    table). Setup launches go through launchBatch (IPC); live-cell edits happen
//    in the Table view's click-to-edit cells. Table semantics match the old
//    table: a Proxy edit relaunches that cell, a URL edit navigates it in place.

/** Switch to the Table view (where each cell's Label/Proxy/URL is editable). */
export async function openTableView(mainWindow: Page): Promise<void> {
  await mainWindow.getByTestId('advanced-toggle').click()
}

/**
 * Widen the app window so the full, dense Table view fits without horizontal
 * scroll — otherwise far-right columns (URL, Actions) land under the sticky
 * Actions cell and aren't clickable. Best-effort: the OS may clamp on a small
 * display, but the table only needs the width, not the height.
 */
export async function widenWindow(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    const w0 = BrowserWindow.getAllWindows()[0]
    if (w0.isMaximized()) w0.unmaximize()
    w0.setContentSize(1840, 980)
  })
}

/**
 * Edit a live cell's Label / Proxy / URL via the Table view's click-to-edit cell
 * (button → input on click; both carry the same accessible name). Must be in the
 * Table view first (`openTableView`).
 */
export async function editTableCell(
  mainWindow: Page,
  kind: 'Label' | 'Proxy' | 'URL',
  i: number,
  value: string,
): Promise<void> {
  const name = `${kind} for cell ${i + 1}`
  await mainWindow.getByRole('button', { name }).click()
  const input = mainWindow.getByRole('textbox', { name })
  await input.fill(value)
  await input.press('Enter')
}

/**
 * Assert a live cell's Table-view Label/Proxy/URL cell holds `expected`. The cell
 * renders a short summary (e.g. the URL column shows only the host), so this opens
 * the click-to-edit input to read its full value, then cancels with Escape.
 */
export async function expectTableCellValue(
  mainWindow: Page,
  kind: 'Label' | 'Proxy' | 'URL',
  i: number,
  expected: string | RegExp,
): Promise<void> {
  const name = `${kind} for cell ${i + 1}`
  await mainWindow.getByRole('button', { name }).click()
  const input = mainWindow.getByRole('textbox', { name })
  await expect(input).toHaveValue(expected)
  await input.press('Escape')
}

/**
 * First non-loopback, non-link-local IPv4 of this machine. Chromium implicitly
 * bypasses configured proxies for loopback (127.0.0.0/8, ::1) and link-local
 * (169.254/16) destinations — so to prove a cell's traffic actually traverses
 * the tagging proxy, the echo server must be reachable on a normal interface IP.
 * Deterministic per machine and fully offline (needs only a local adapter).
 */
export function nonLoopbackHost(): string | null {
  for (const ifaces of Object.values(networkInterfaces())) {
    for (const ni of ifaces ?? []) {
      if (ni.family === 'IPv4' && !ni.internal && !ni.address.startsWith('169.254.')) {
        return ni.address
      }
    }
  }
  // No usable interface (e.g. a `--network none` container or a fully offline
  // box). Callers should test.skip() rather than fail — this is the one spec
  // with an environmental dependency the rest of the offline harness lacks.
  return null
}

/** Point the app's proxy-verification fetch at `url` (settings.setIpEchoUrl). */
export function setIpEchoUrl(mainWindow: Page, url: string): Promise<void> {
  return mainWindow.evaluate((u) => window.panoptly.settings.setIpEchoUrl(u), url)
}

// ── IPC drivers (the renderer's own bridge) ─────────────────────────────────

export function setGridSize(mainWindow: Page, rows: number, cols: number): Promise<void> {
  return mainWindow.evaluate(
    ([r, c]) => window.panoptly.grid.setSize(r, c),
    [rows, cols] as const,
  )
}

export interface BatchItem { slotIndex: number; proxyLine: string; url: string; reuseSession?: boolean }

export function launchBatch(mainWindow: Page, items: BatchItem[]): Promise<void> {
  return mainWindow.evaluate(
    (its) => window.panoptly.launchBatch({ items: its, concurrency: 5, delayMs: 0 }),
    items,
  )
}

/** Current live-cell count, read from the authoritative grid state in main. */
export function liveCount(mainWindow: Page): Promise<number> {
  return mainWindow.evaluate(async () => {
    const g = await window.panoptly.getGridState()
    return g.cells.filter((c) => c.state === 'live').length
  })
}

/** Snapshot the current arrangement (the WorkspacesMenu "Save" path). */
export function snapshot(mainWindow: Page): Promise<unknown> {
  return mainWindow.evaluate(() => window.panoptly.session.snapshot())
}

/** Restore a snapshot (the WorkspacesMenu "load" path). Cells come back parked. */
export function restore(mainWindow: Page, file: unknown): Promise<boolean> {
  return mainWindow.evaluate((f) => window.panoptly.session.restore(f as never), file)
}

export interface ParkedInfo { partition: string; originalSlotIndex: number; lastUrl?: string }

/** Read the parked tray by snapshotting (parked cells are state==='parked'). */
export async function parkedCells(mainWindow: Page): Promise<ParkedInfo[]> {
  const file = (await snapshot(mainWindow)) as {
    cells: { state: string; partition: string; slotIndex: number; url?: string }[]
  }
  return file.cells
    .filter((c) => c.state === 'parked')
    .map((c) => ({ partition: c.partition, originalSlotIndex: c.slotIndex, lastUrl: c.url }))
}

export function remount(mainWindow: Page, partition: string, targetSlotIndex: number): Promise<void> {
  return mainWindow.evaluate(
    ([p, t]) => window.panoptly.parked.remount(p as string, t as number),
    [partition, targetSlotIndex] as const,
  )
}

// ── Emulation / location / proxy-test drivers ───────────────────────────────

export function setViewportWidth(mainWindow: Page, width: number): Promise<void> {
  return mainWindow.evaluate((w) => window.panoptly.settings.setViewportWidth(w), width)
}

export function setLocation(mainWindow: Page, id: string | null): Promise<void> {
  return mainWindow.evaluate((i) => window.panoptly.settings.setLocation(i), id)
}

export function setCellOverride(
  mainWindow: Page,
  patch: { slotIndex: number; viewportWidth?: number; zoomFactor?: number },
): Promise<void> {
  return mainWindow.evaluate((p) => window.panoptly.cell.setOverride(p), patch)
}

export interface ProxyTestResult { line: string; ok: boolean; ip?: string; error?: string; latencyMs?: number }

export function testProxies(mainWindow: Page, lines: string[]): Promise<ProxyTestResult[]> {
  return mainWindow.evaluate((ls) => window.panoptly.testProxies(ls), lines)
}

export function closeCell(mainWindow: Page, slotIndex: number): Promise<void> {
  return mainWindow.evaluate((s) => window.panoptly.cell.close(s), slotIndex)
}

/** window.innerWidth as seen inside a cell page (reflects viewport emulation). */
export function innerWidth(page: Page): Promise<number> {
  return page.evaluate(() => window.innerWidth)
}

// ── Mirror / Co-pilot drivers + state capture ───────────────────────────────

export function setMirrorMode(mainWindow: Page, enabled: boolean): Promise<void> {
  return mainWindow.evaluate((e) => window.panoptly.mirror.setMode(e), enabled)
}

export function setMirrorLeader(mainWindow: Page, slotIndex: number): Promise<void> {
  return mainWindow.evaluate((s) => window.panoptly.mirror.setLeader(s), slotIndex)
}

export function mirrorNav(mainWindow: Page, action: 'back' | 'forward' | 'reload'): Promise<void> {
  return mainWindow.evaluate((a) => window.panoptly.mirror.nav({ action: a }), action)
}

/** Capture MIRROR_STATE pushes into window.__mirror for later reads. */
export function installMirrorCapture(mainWindow: Page): Promise<void> {
  return mainWindow.evaluate(() => {
    const w = window as unknown as { __mirror: { enabled: boolean; leaderSlot: number | null } }
    w.__mirror = { enabled: false, leaderSlot: null }
    window.panoptly.on.mirrorState((d) => {
      w.__mirror = { enabled: d.enabled, leaderSlot: d.leaderSlot }
    })
  })
}

export function getMirror(
  mainWindow: Page,
): Promise<{ enabled: boolean; leaderSlot: number | null }> {
  return mainWindow.evaluate(() => {
    const w = window as unknown as { __mirror: { enabled: boolean; leaderSlot: number | null } }
    return w.__mirror
  })
}

// ── Proxy-verification capture ──────────────────────────────────────────────
// verifyProxy pushes CELL_PROXY_VERIFIED per slot after launch. Install a sink
// in the renderer *before* launching so we can read the app's reported exit IP.

export function installVerifiedCapture(mainWindow: Page): Promise<void> {
  return mainWindow.evaluate(() => {
    const w = window as unknown as { __verified: Record<number, { ip: string; geo: string; dead: boolean }> }
    w.__verified = {}
    window.panoptly.on.cellProxyVerified((d) => {
      w.__verified[d.slotIndex] = { ip: d.ip, geo: d.geo, dead: d.dead }
    })
  })
}

export function getVerified(
  mainWindow: Page,
  slot: number,
): Promise<{ ip: string; geo: string; dead: boolean } | undefined> {
  return mainWindow.evaluate((s) => {
    const w = window as unknown as { __verified: Record<number, { ip: string; geo: string; dead: boolean }> }
    return w.__verified?.[s]
  }, slot)
}
