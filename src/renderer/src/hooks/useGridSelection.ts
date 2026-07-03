import { useCallback, useEffect, useRef, useState } from 'react'
import type { GridStatePayload } from '../../../shared/types'
import type { SelectPick } from '../shell/statusbar/BulkActionBar'

type Cells = GridStatePayload['cells']

export interface GridSelection {
  selectMode: boolean
  selectedSlots: Set<number>
  selectPick: SelectPick | null
  toggleSelectMode: () => void
  exitSelectMode: () => void
  toggleSelectSlot: (i: number) => void
  setSelectSlots: (slots: Set<number>) => void
  applySelectPick: (key: SelectPick) => void
  bulkReload: () => void
  /** Mutes the selection, or unmutes it if any selected cell is already muted
   *  (a smart toggle, matching the toolbar's Mute-all — SEL-02). */
  bulkMute: () => void
  /** Whether the Mute action would mute (false) or unmute (true) the selection. */
  bulkAnyMuted: boolean
  bulkVerify: () => void
  bulkPark: () => void
  bulkClose: () => void
}

/**
 * Grid select mode (bulk actions). Owns the selection set + the active quick-pick
 * (All / Live / Dead / Crashed / Muted), the per-cell toggle, the quick-pick →
 * selection mapping, and the bulk operations over the selection. A cell-body press
 * (the `cellSelected` agent IPC) toggles selection while selecting, otherwise it
 * focuses the cell via `onFocusCell` (focus lives with the roving-nav hook).
 */
export function useGridSelection(cells: Cells, onFocusCell: (slot: number) => void): GridSelection {
  const [selectMode, setSelectMode] = useState(false)
  const [selectedSlots, setSelectedSlots] = useState<Set<number>>(new Set())
  const [selectPick, setSelectPick] = useState<SelectPick | null>(null)

  // Refs so the once-registered cellSelected handler reads the latest values.
  const selectModeRef = useRef(false)
  useEffect(() => {
    selectModeRef.current = selectMode
  }, [selectMode])
  const onFocusRef = useRef(onFocusCell)
  useEffect(() => {
    onFocusRef.current = onFocusCell
  }, [onFocusCell])

  useEffect(
    () =>
      window.panoptly.on.cellSelected((slot) => {
        if (selectModeRef.current) {
          setSelectPick(null)
          setSelectedSlots((prev) => {
            const next = new Set(prev)
            if (next.has(slot)) next.delete(slot)
            else next.add(slot)
            return next
          })
        } else {
          onFocusRef.current(slot)
        }
      }),
    [],
  )

  const exitSelectMode = useCallback((): void => {
    setSelectMode(false)
    setSelectedSlots(new Set())
    setSelectPick(null)
  }, [])

  const toggleSelectMode = useCallback((): void => {
    setSelectMode((on) => {
      if (on) {
        setSelectedSlots(new Set())
        setSelectPick(null)
      }
      return !on
    })
  }, [])

  const toggleSelectSlot = useCallback((i: number): void => {
    setSelectPick(null)
    setSelectedSlots((prev) => {
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }, [])

  const setSelectSlots = useCallback((slots: Set<number>): void => {
    setSelectPick(null)
    setSelectedSlots(slots)
  }, [])

  const applySelectPick = useCallback(
    (key: SelectPick): void => {
      const sel = new Set<number>()
      for (const c of cells) {
        const ok =
          key === 'all'
            ? c.state !== 'empty'
            : key === 'live'
              ? c.status === 'live'
              : key === 'dead'
                ? c.status === 'dead' || c.status === 'error'
                : key === 'crashed'
                  ? c.status === 'crashed'
                  : !!c.muted
        if (ok) sel.add(c.slotIndex)
      }
      setSelectedSlots(sel)
      setSelectPick(key)
    },
    [cells],
  )

  const bulkSelected = useCallback((fn: (i: number) => void): void => selectedSlots.forEach(fn), [selectedSlots])
  // Reload the selection through the staggered reload path (reload concurrency +
  // delay settings) rather than firing every reload at once.
  const bulkReload = useCallback(() => void window.panoptly.reloadMany([...selectedSlots], 'normal'), [selectedSlots])
  const bulkAnyMuted = [...selectedSlots].some((i) => cells.find((c) => c.slotIndex === i)?.muted)
  const bulkMute = useCallback(
    () => bulkSelected((i) => void window.panoptly.cell.setMuted(i, !bulkAnyMuted)),
    [bulkSelected, bulkAnyMuted],
  )
  const bulkVerify = useCallback(() => bulkSelected((i) => void window.panoptly.cell.verify(i)), [bulkSelected])
  const bulkPark = useCallback(() => {
    bulkSelected((i) => void window.panoptly.cell.park(i))
    exitSelectMode()
  }, [bulkSelected, exitSelectMode])
  const bulkClose = useCallback(() => {
    bulkSelected((i) => void window.panoptly.cell.close(i))
    exitSelectMode()
  }, [bulkSelected, exitSelectMode])

  return {
    selectMode,
    selectedSlots,
    selectPick,
    toggleSelectMode,
    exitSelectMode,
    toggleSelectSlot,
    setSelectSlots,
    applySelectPick,
    bulkReload,
    bulkMute,
    bulkAnyMuted,
    bulkVerify,
    bulkPark,
    bulkClose,
  }
}
