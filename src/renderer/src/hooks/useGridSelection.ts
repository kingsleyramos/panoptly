import { useCallback, useEffect, useRef, useState } from 'react'
import type { GridStatePayload } from '../../../shared/types'
import type { SelectPick } from '../shell/statusbar/BulkActionBar'
import { rangeInOrder } from '../lib/selectionRange'

type Cells = GridStatePayload['cells']

export interface GridSelection {
  selectMode: boolean
  selectedSlots: Set<number>
  selectPick: SelectPick | null
  toggleSelectMode: () => void
  exitSelectMode: () => void
  toggleSelectSlot: (i: number) => void
  /** Modifier-aware selection: Shift extends a range from the anchor cell,
   *  otherwise toggles the cell (and moves the anchor). */
  selectSlot: (slot: number, mods?: { shift?: boolean; meta?: boolean }) => void
  /** Select every non-empty cell (enters select mode) — the Ctrl/Cmd+A action. */
  selectAll: () => void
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
  // Latest cells (for range order) + the range anchor (last plainly-picked cell).
  const cellsRef = useRef(cells)
  useEffect(() => {
    cellsRef.current = cells
  }, [cells])
  const anchorRef = useRef<number | null>(null)

  // Modifier-aware pick: Shift + an existing anchor selects the whole range from
  // the anchor to this cell (display order, unioned with the current selection);
  // otherwise toggle the cell and make it the new anchor. Stable (reads via refs).
  const selectSlot = useCallback((slot: number, mods?: { shift?: boolean; meta?: boolean }): void => {
    setSelectPick(null)
    if (mods?.shift && anchorRef.current !== null) {
      const order = cellsRef.current.filter((c) => c.state !== 'empty').map((c) => c.slotIndex)
      const range = rangeInOrder(order, anchorRef.current, slot)
      if (range.length > 0) {
        // Keep the anchor so a further Shift-click extends from the same origin.
        setSelectedSlots((prev) => {
          const next = new Set(prev)
          range.forEach((s) => next.add(s))
          return next
        })
        return
      }
    }
    anchorRef.current = slot
    setSelectedSlots((prev) => {
      const next = new Set(prev)
      if (next.has(slot)) next.delete(slot)
      else next.add(slot)
      return next
    })
  }, [])

  useEffect(
    () =>
      window.panoptly.on.cellSelected((d) => {
        if (selectModeRef.current) selectSlot(d.slot, { shift: d.shift, meta: d.meta })
        else onFocusRef.current(d.slot)
      }),
    [selectSlot],
  )

  // Select every non-empty cell (Ctrl/Cmd+A), entering select mode if needed.
  const selectAll = useCallback((): void => {
    const sel = new Set<number>()
    for (const c of cellsRef.current) if (c.state !== 'empty') sel.add(c.slotIndex)
    if (sel.size === 0) return
    setSelectMode(true)
    setSelectPick('all')
    setSelectedSlots(sel)
  }, [])

  // Ctrl/Cmd+A selects all cells — but not while typing in a field, and only when
  // the renderer (not a focused native cell view) has the keydown.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.key === 'a' || e.key === 'A') && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const t = e.target as HTMLElement | null
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
        if (cellsRef.current.filter((c) => c.state !== 'empty').length === 0) return
        e.preventDefault()
        selectAll()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectAll])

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

  // Plain toggle (keyboard Enter/Space, table checkbox) — a modifier-free pick.
  const toggleSelectSlot = useCallback((i: number): void => selectSlot(i), [selectSlot])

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
    selectSlot,
    selectAll,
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
