/**
 * Parked-tray display helpers.
 */

/**
 * Compact a raw session partition for display (#28). Partitions are minted as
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
