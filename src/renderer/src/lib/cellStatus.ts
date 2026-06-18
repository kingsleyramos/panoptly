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

/** Keys used for status coloring: browser-ish states plus the empty-slot case. */
export type StatusColorKey = 'live' | 'loading' | 'error' | 'idle' | 'empty'

/** CSS color value for each status shown in the UI. */
export const STATUS_COLOR: Record<StatusColorKey, string> = {
  live:    '#22c55e',   // green-500  — page loaded
  loading: '#f59e0b',   // amber-500  — loading (matches brand primary)
  error:   '#dc2626',   // red-600    — navigation failed (dead/error)
  idle:    '#3b82f6',   // blue-500   — open, no page loaded yet
  empty:   'transparent',
}

/** Tailwind class for a subtle background tint on error cells. */
export const STATUS_BG: Partial<Record<StatusColorKey, string>> = {
  error: 'bg-destructive/[0.04]',
}
