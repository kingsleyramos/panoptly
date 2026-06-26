import { useCallback, useEffect, useState } from 'react'
import type { GridStatePayload } from '../../../shared/types'

type CellInfo = GridStatePayload['cells'][number]

/**
 * Roving-tabindex keyboard navigation across the packed grid cells. Owns the
 * focused-slot state and returns:
 *  - `focusedSlot` / `setFocusedSlot` — the current roving focus (the setter is
 *    also used by click + cell-selected IPC to move focus),
 *  - `handleCellKeyDown` — per-cell keydown: arrows / Home / End move by display
 *    POSITION (mapped back to the slot index), skipping closed gaps.
 *
 * Also keeps focus on a still-existing cell after a close, and binds Alt+1–9 to
 * focus the N-th cell in display order.
 */
export function useGridKeyboardNav(
  cells: CellInfo[],
  cols: number,
): {
  focusedSlot: number
  setFocusedSlot: React.Dispatch<React.SetStateAction<number>>
  handleCellKeyDown: (e: React.KeyboardEvent) => void
} {
  const [focusedSlot, setFocusedSlot] = useState(0)

  const handleCellKeyDown = useCallback(
    (e: React.KeyboardEvent): void => {
      const order = cells.map((c) => c.slotIndex)
      const M = order.length
      if (M === 0) return
      const moveP: Record<string, (p: number) => number> = {
        ArrowRight: (p) => p + 1,
        ArrowLeft: (p) => p - 1,
        ArrowDown: (p) => p + cols,
        ArrowUp: (p) => p - cols,
        Home: () => 0,
        End: () => M - 1,
      }
      const fn = moveP[e.key]
      if (!fn) return
      e.preventDefault()
      setFocusedSlot((s) => {
        const cur = order.indexOf(s)
        const np = fn(cur < 0 ? 0 : cur)
        return np >= 0 && np < M ? order[np] : s
      })
    },
    [cells, cols],
  )

  // Keep the roving focus on a cell that still exists (e.g. after a close).
  useEffect(() => {
    setFocusedSlot((s) => {
      const order = cells.map((c) => c.slotIndex)
      if (order.length === 0) return 0
      return order.includes(s) ? s : order[0]
    })
  }, [cells])

  // Alt+1–9 focuses the N-th cell in display order directly.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
        const n = parseInt(e.key, 10) - 1
        const order = cells.map((c) => c.slotIndex)
        if (n < order.length) {
          setFocusedSlot(order[n])
          e.preventDefault()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cells])

  return { focusedSlot, setFocusedSlot, handleCellKeyDown }
}
