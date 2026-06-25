/**
 * The cell's display name: its label / persona when set, otherwise determined
 * by `mode`:
 *   'number' (default) — zero-padded slot index ("01", "02", …)
 *   'dash'             — an en-dash "–" (minimal, persona-first UI)
 *
 * Shared by CellChrome and Inspector so the two never drift.
 */
export function cellName(slotIndex: number, label?: string, mode: 'number' | 'dash' = 'number'): string {
  const l = label?.trim()
  if (l) return l
  return mode === 'dash' ? '–' : String(slotIndex + 1).padStart(2, '0')
}
