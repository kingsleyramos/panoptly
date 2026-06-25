/**
 * The cell's display name: its label / persona when set, otherwise the
 * zero-padded cell number ("01", "02", …) — per the design (the page hostname
 * lives in the footer / title, not the name). A no-label, no-proxy cell reads
 * "01".
 *
 * Shared by the cell header ([CellChrome]) and the right [Inspector] so the two
 * never drift (they did once: the inspector showed "Cell 1" while the header
 * showed "01").
 */
export function cellName(slotIndex: number, label?: string): string {
  const l = label?.trim()
  return l || String(slotIndex + 1).padStart(2, '0')
}
