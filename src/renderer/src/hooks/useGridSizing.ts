import { useCallback, useEffect, useState } from 'react'
import { getGridSizing, setGridSizing as persistGridSizing, type GridSizingPref } from '../lib/uiState'

export interface GridSizing {
  /** Sizing mode + direction (the ▦ Fit ▾ menu); persisted. */
  gridSizing: GridSizingPref
  /** Set mode/direction: persist, reset page+scroll, and push all three to main. */
  applyGridSizing: (next: GridSizingPref) => void
  /** Current page (Pages mode). */
  gridPage: number
  changeGridPage: (p: number) => void
  /** Scroll offset (Snap-scroll). The scroll-snap handlers in the render set this. */
  gridScroll: { left: number; top: number }
  setGridScroll: React.Dispatch<React.SetStateAction<{ left: number; top: number }>>
}

/**
 * Grid sizing mode/direction (persisted) plus the transient page (Pages) and
 * scroll offset (Snap-scroll). Mutations push to main so the native cell views
 * follow. Page + scroll reset whenever the mode/direction OR the grid window
 * (`cols`×`rows`) changes (main resets in lock-step). The persisted sizing is
 * pushed to main once on mount so the native bounds match.
 */
export function useGridSizing(cols: number, rows: number): GridSizing {
  const [gridSizing, setGridSizingState] = useState<GridSizingPref>(() => getGridSizing())
  const [gridPage, setGridPage] = useState(0)
  const [gridScroll, setGridScroll] = useState<{ left: number; top: number }>({ left: 0, top: 0 })

  // A new grid window (C×R) can leave the page/scroll out of range — reset both.
  useEffect(() => {
    setGridPage(0)
    setGridScroll({ left: 0, top: 0 })
  }, [cols, rows])

  // Push the persisted sizing to main once on mount so native bounds match.
  useEffect(() => {
    void window.panoptly.grid.setSizing(gridSizing.mode, gridSizing.dir)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const applyGridSizing = useCallback((next: GridSizingPref): void => {
    setGridSizingState(next)
    persistGridSizing(next)
    setGridPage(0)
    setGridScroll({ left: 0, top: 0 })
    void window.panoptly.grid.setSizing(next.mode, next.dir)
    void window.panoptly.grid.setPage(0)
    void window.panoptly.grid.setScroll(0, 0)
  }, [])

  const changeGridPage = useCallback((p: number): void => {
    setGridPage(Math.max(0, p))
    void window.panoptly.grid.setPage(Math.max(0, p))
  }, [])

  return { gridSizing, applyGridSizing, gridPage, changeGridPage, gridScroll, setGridScroll }
}
