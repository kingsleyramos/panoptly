import type { CellStatus, CellProxyVerifiedPayload } from '../../../shared/types'

/**
 * Combined visual status for a cell — merges browser load state and proxy
 * verification result into a single priority-ordered value.
 *
 * Priority (highest → lowest):
 *   error   — browser navigation failed OR proxy verified as dead
 *   loading — browser is loading OR proxy verification in progress
 *   live    — browser live AND proxy verified successfully
 *   idle    — browser live but proxy not yet verified
 *   empty   — no cell running
 */
export type DisplayStatus = 'error' | 'loading' | 'live' | 'idle' | 'empty'

export function getDisplayStatus(
  browserStatus: CellStatus | undefined,
  verification: CellProxyVerifiedPayload | undefined,
  isLive: boolean,
): DisplayStatus {
  if (!isLive || !browserStatus) return 'empty'
  if (browserStatus === 'dead' || browserStatus === 'error' || verification?.dead) return 'error'
  if (browserStatus === 'loading') return 'loading'
  if (browserStatus === 'live' && verification && !verification.dead) return 'live'
  return 'idle'  // live but not yet verified
}

/** CSS color value for each display status */
export const STATUS_COLOR: Record<DisplayStatus, string> = {
  live:    '#22c55e',   // green-500
  loading: '#f59e0b',   // amber-500 (matches brand primary)
  error:   '#dc2626',   // red-600
  idle:    '#3b82f6',   // blue-500 — live but verifying
  empty:   'transparent',
}

/** Tailwind class for a subtle background tint on error cells */
export const STATUS_BG: Partial<Record<DisplayStatus, string>> = {
  error: 'bg-destructive/[0.04]',
}
