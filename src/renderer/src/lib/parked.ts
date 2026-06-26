/**
 * Parked-cell display helpers.
 */
import type { ParkReason } from '../../../shared/types'

/** Human copy for a parked cell's "why parked" line, by reason. Shared by the
 *  in-grid parked card and the inspector's parked view. */
export const PARK_REASON_TEXT: Record<ParkReason, string> = {
  manual: 'Parked manually',
  'governor-cap': 'Auto-parked · awake-cell cap',
  'governor-pressure': 'Auto-parked · memory pressure',
  restored: 'Restored from session',
}

/**
 * Compact a raw session partition for display. Partitions are minted as
 * `persist:cell-<n>` (reused session) or `cell-<n>-<epoch-ms>` (fresh) — the
 * `persist:` prefix and the long timestamp are noise in the tray. Collapse to
 * `cell-<n>` (reused) or `cell-<n>·<last4 of timestamp>` (fresh, kept short but
 * still distinct between two fresh sessions of the same slot). The full id stays
 * available via a title tooltip on the cell.
 */
export function shortPartition(partition: string): string {
  const noPrefix = partition.replace(/^persist:/, '')
  const fresh = noPrefix.match(/^(cell-\d+)-(\d+)$/)
  if (fresh) {
    const [, base, ts] = fresh
    return `${base}·${ts.slice(-4)}`
  }
  return noPrefix
}
