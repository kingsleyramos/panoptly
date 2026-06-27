/**
 * The cell's display name: its label / persona when set, otherwise determined
 * by `mode`:
 *   'number' (default) — the frozen default name (position # at creation, from
 *                        `defaultName`), falling back to the slot index if absent
 *   'dash'             — an en-dash "–" (minimal, persona-first UI)
 *
 * Shared by CellChrome and Inspector so the two never drift.
 */
export function cellName(
  slotIndex: number,
  label?: string,
  mode: 'number' | 'dash' = 'number',
  defaultName?: string,
): string {
  const l = label?.trim()
  if (l) return l
  if (mode === 'dash') return '–'
  return defaultName?.trim() || String(slotIndex + 1)
}
