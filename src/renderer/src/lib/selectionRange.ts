/**
 * Range selection helper shared by the grid (display order) and the table
 * (visible / sorted-filtered order). Given the ordered slot ids currently on
 * screen plus an anchor and a target, returns every slot from the anchor to the
 * target inclusive, regardless of click direction. Empty when either endpoint is
 * not present (e.g. filtered out), so callers fall back to a plain toggle.
 */
export function rangeInOrder(order: number[], anchor: number, target: number): number[] {
  const ai = order.indexOf(anchor)
  const ti = order.indexOf(target)
  if (ai === -1 || ti === -1) return []
  const [lo, hi] = ai <= ti ? [ai, ti] : [ti, ai]
  return order.slice(lo, hi + 1)
}
