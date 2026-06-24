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

import { tokens } from '@fluentui/react-components'
import {
  CheckmarkCircle12Filled,
  Circle12Filled,
  Circle12Regular,
  DismissCircle12Filled,
  type FluentIcon,
} from '@fluentui/react-icons'
import type { CellStatus } from '../../../shared/types'

/**
 * Fluent-token color per browser status, shared by the config table's Browser
 * column AND the per-cell chrome dot so the two can never show different colors.
 * `dead` aliases `error` (a failed nav is displayed as "error").
 */
export const STATUS_TOKEN: Record<string, string> = {
  live: tokens.colorStatusSuccessForeground1,
  loading: tokens.colorStatusWarningForeground1,
  error: tokens.colorStatusDangerForeground1,
  dead: tokens.colorStatusDangerForeground1,
  crashed: tokens.colorStatusDangerForeground1,
  // #42 — idle is "open, nothing loaded yet"; keep it neutral so brand stays
  // reserved for the mirror-leader signal (and distinct from empty's Foreground4).
  idle: tokens.colorNeutralForeground3,
  empty: tokens.colorNeutralForeground4,
}

/**
 * #16 — a distinct SHAPE per browser status (on top of color) so status is
 * readable without relying on color alone. `loading` keeps a filled dot that the
 * caller pulses (motion is the non-color cue); the others are distinct glyphs.
 */
export const STATUS_ICON: Record<string, FluentIcon> = {
  live: CheckmarkCircle12Filled,
  loading: Circle12Filled,
  error: DismissCircle12Filled,
  dead: DismissCircle12Filled,
  crashed: DismissCircle12Filled,
  // P12 — idle and empty were the same hollow ring with a near-identical color.
  // Give them distinct shapes: a launched-but-blank cell is "present" (filled
  // neutral dot), an empty slot is "absent" (hollow ring).
  idle: Circle12Filled,
  empty: Circle12Regular,
}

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
 * #14 — count of live cells whose proxy verification is dead. Browser-load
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
 * M4 — count of live cells whose renderer crashed. A crashed cell keeps
 * `state === 'live'` (the WebContentsView stays mounted) but its `status` flips
 * to 'crashed'; without a toolbar headline this is invisible in a 20–30-cell
 * batch. Separate from the "N dead" (failed-load) and "N proxy-dead" counts.
 */
export function countCrashed(
  liveCells: ReadonlyArray<{ status: CellStatus }>,
): number {
  return liveCells.filter((c) => c.status === 'crashed').length
}
