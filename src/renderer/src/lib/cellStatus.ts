/**
 * Browser status presentation helpers.
 *
 * A cell's `status` describes ONLY the browser navigation lifecycle. It has
 * nothing to do with the proxy — proxy health is tracked separately via
 * `CellProxyVerifiedPayload` and shown in its own column / cell-chrome badge.
 *
 * Browser status values (see CellStatus in shared/types.ts) mean:
 *   idle    — browser is open but no page has been loaded yet (blank cell with
 *             no URL). Set when a cell is launched/restored without a saved URL.
 *   loading — a page is currently loading (did-start-loading).
 *   live    — the current page finished loading successfully (did-finish-load).
 *   dead    — navigation failed (did-fail-load with a real error). Shown as
 *             "error" in the UI.
 *   error   — an explicit error state, displayed the same as "dead".
 *
 * Note: the table's Browser Status column maps these to colors directly and
 * deliberately does NOT fold in proxy verification — doing so previously made
 * an "error" stick after a successful reload because a dead-proxy result
 * overrode the live browser state.
 */

import type { CellStatus } from '../../../shared/types'

/**
 * Browser-status colour as a design-token CSS variable (custom design system),
 * for the cell header dot. Mirrors STATUS_TOKEN but uses --status-* vars.
 */
export const STATUS_VAR: Record<string, string> = {
  live: 'var(--status-live)',
  loading: 'var(--status-loading)',
  idle: 'var(--status-idle)',
  dead: 'var(--status-dead)',
  error: 'var(--status-dead)',
  crashed: 'var(--status-crashed)',
  empty: 'var(--faint)',
}

/**
 * Left-edge 3px status bar colour (README mapping): green = live + proxy
 * verified, amber = loading/verifying, red = browser error or proxy down,
 * blue = live but not yet verified. Idle is neutral.
 */
export function statusBarColor(
  status: CellStatus | undefined,
  verified: { dead: boolean } | undefined,
  hasProxy: boolean,
): string {
  if (status === 'dead' || status === 'error' || status === 'crashed' || verified?.dead) {
    return 'var(--status-dead)'
  }
  if (status === 'loading') return 'var(--status-loading)'
  if (status === 'live') {
    if (!hasProxy) return 'var(--status-live)'
    return verified ? 'var(--status-live)' : 'var(--status-unverified)'
  }
  return 'var(--status-idle)'
}

/**
 * Count of live cells whose proxy verification is dead. Browser-load
 * ("N live") and proxy-health ("N proxy-dead") are separate signals; the toolbar
 * surfaces both so a working page through a dead proxy can't read as all-clear.
 */
export function countProxyDead(
  liveCells: ReadonlyArray<{ slotIndex: number }>,
  proxyVerified: ReadonlyMap<number, { dead: boolean }>,
): number {
  return liveCells.filter((c) => proxyVerified.get(c.slotIndex)?.dead === true).length
}

/**
 * Count of live cells that are LEAKING: a proxy is configured but the verified
 * exit IP equals the real IP, so traffic isn't masked. Distinct from proxy-dead
 * (the proxy failed outright) — a leak looks "verified" but exposes the real IP,
 * so it must headline separately and never read as all-clear.
 */
export function countProxyLeak(
  liveCells: ReadonlyArray<{ slotIndex: number; proxy?: { raw?: string } }>,
  proxyVerified: ReadonlyMap<number, { dead: boolean; direct?: boolean }>,
): number {
  return liveCells.filter((c) => {
    const pv = proxyVerified.get(c.slotIndex)
    return !!c.proxy?.raw && pv?.dead !== true && pv?.direct === true
  }).length
}

/**
 * Count of live cells whose renderer crashed. A crashed cell keeps
 * `state === 'live'` (the WebContentsView stays mounted) but its `status` flips
 * to 'crashed'; without a toolbar headline this is invisible in a 20–30-cell
 * batch. Separate from the "N dead" (failed-load) and "N proxy-dead" counts.
 */
export function countCrashed(
  liveCells: ReadonlyArray<{ status: CellStatus }>,
): number {
  return liveCells.filter((c) => c.status === 'crashed').length
}
