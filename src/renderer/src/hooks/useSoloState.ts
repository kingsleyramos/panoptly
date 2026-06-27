import { useEffect, useState } from 'react'

/**
 * The expanded (solo) cell — `null` when no cell is expanded. Main owns the truth
 * (toggled via `window.panoptly.cell.solo`); this reflects its `cellSoloState`
 * pushes. Esc exits solo while one is active (so you don't have to hunt the ⋯ menu
 * for "Exit expanded view").
 */
export function useSoloState(): number | null {
  const [soloedSlot, setSoloedSlot] = useState<number | null>(null)

  useEffect(() => window.panoptly.on.cellSoloState((d) => setSoloedSlot(d.slotIndex)), [])

  useEffect(() => {
    if (soloedSlot === null) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') void window.panoptly.cell.solo(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [soloedSlot])

  return soloedSlot
}
