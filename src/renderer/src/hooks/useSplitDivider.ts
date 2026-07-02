import { useCallback, useRef, useState } from 'react'
import {
  getSplitRatio,
  setSplitRatio as persistSplitRatio,
  clampSplitRatio,
  SPLIT_RATIO_MIN,
  SPLIT_RATIO_MAX,
  SPLIT_RATIO_DEFAULT,
} from '../lib/uiState'
import { CHROME_HEIGHT, STATUS_BAR_HEIGHT } from '../../../shared/constants'

export interface SplitDivider {
  /** The table pane's share of the content area (0..1), persisted. */
  splitRatio: number
  startSplitDrag: (e: React.MouseEvent) => void
  nudgeSplit: (e: React.KeyboardEvent) => void
  /** Double-click the divider to snap back to the default 50/50 split (TBL-07). */
  resetSplit: () => void
}

/**
 * The Split-view divider: the table pane's share of the content area (persisted),
 * resized by dragging the divider or by arrow / Page / Home / End on the focused
 * `role="separator"`. Dragging resends `panel.setHeight` live so the native grid
 * tracks the cursor (the panel-height effect reconciles after commit); the ratio
 * persists on release. `height` is the current window height.
 */
export function useSplitDivider(height: number): SplitDivider {
  const [splitRatio, setSplitRatio] = useState<number>(() => getSplitRatio())

  const splitDragRef = useRef<{ startY: number; startRatio: number } | null>(null)
  const startSplitDrag = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      const avail = Math.max(1, height - CHROME_HEIGHT - STATUS_BAR_HEIGHT)
      splitDragRef.current = { startY: e.clientY, startRatio: splitRatio }
      let last = splitRatio
      const onMove = (ev: MouseEvent): void => {
        if (!splitDragRef.current) return
        const dy = ev.clientY - splitDragRef.current.startY
        const r = clampSplitRatio(splitDragRef.current.startRatio + dy / avail)
        last = r
        setSplitRatio(r)
        window.panoptly.panel.setHeight(Math.round(avail * r))
      }
      const onUp = (): void => {
        splitDragRef.current = null
        persistSplitRatio(last)
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    [height, splitRatio],
  )

  const nudgeSplit = useCallback(
    (e: React.KeyboardEvent): void => {
      const STEP = 0.02
      const PAGE = 0.08
      let next: number | null = null
      if (e.key === 'ArrowUp') next = splitRatio - STEP
      else if (e.key === 'ArrowDown') next = splitRatio + STEP
      else if (e.key === 'PageUp') next = splitRatio - PAGE
      else if (e.key === 'PageDown') next = splitRatio + PAGE
      else if (e.key === 'Home') next = SPLIT_RATIO_MIN
      else if (e.key === 'End') next = SPLIT_RATIO_MAX
      if (next === null) return
      e.preventDefault()
      const clamped = clampSplitRatio(next)
      setSplitRatio(clamped)
      persistSplitRatio(clamped)
    },
    [splitRatio],
  )

  const resetSplit = useCallback((): void => {
    setSplitRatio(SPLIT_RATIO_DEFAULT)
    persistSplitRatio(SPLIT_RATIO_DEFAULT)
  }, [])

  return { splitRatio, startSplitDrag, nudgeSplit, resetSplit }
}
