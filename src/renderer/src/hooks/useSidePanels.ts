import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getRailWidth,
  setRailWidth as persistRailWidth,
  clampRailWidth,
  RAIL_WIDTH_MIN,
  RAIL_WIDTH_MAX,
  getInspectorWidth,
  setInspectorWidth as persistInspectorWidth,
  clampInspectorWidth,
  INSPECTOR_WIDTH_MIN,
  INSPECTOR_WIDTH_MAX,
  getRailCollapsed,
  setRailCollapsed as persistRailCollapsed,
  getInspectorCollapsed,
  setInspectorCollapsed as persistInspectorCollapsed,
} from '../lib/uiState'
import { SIDEBAR_COLLAPSED_WIDTH } from '../../../shared/constants'

export interface SidePanels {
  railCollapsed: boolean
  setRailCollapsed: React.Dispatch<React.SetStateAction<boolean>>
  inspectorCollapsed: boolean
  setInspectorCollapsed: React.Dispatch<React.SetStateAction<boolean>>
  railSize: number
  inspectorSize: number
  /** Effective width: the collapsed-strip width when collapsed, else the size. */
  railWidth: number
  inspectorWidth: number
  /** Mouse-drag the inner edge to resize (live update + persist on release). */
  startRailDrag: (e: React.MouseEvent) => void
  startInspectorDrag: (e: React.MouseEvent) => void
  /** Arrow / Home / End nudge the focused resize separator. */
  nudgeRail: (e: React.KeyboardEvent) => void
  nudgeInspector: (e: React.KeyboardEvent) => void
}

/**
 * The left workspace rail + right inspector panels: collapse state and the
 * drag-resizable widths. Widths are clamped + persisted to uiState; collapsing
 * overrides the width with the 26px strip. Resizing is by mouse-drag of the inner
 * edge or by arrow-key nudge on the focused `role="separator"`.
 */
export function useSidePanels(): SidePanels {
  const [railCollapsed, setRailCollapsed] = useState<boolean>(() => getRailCollapsed())
  const [inspectorCollapsed, setInspectorCollapsed] = useState<boolean>(() => getInspectorCollapsed())
  const [railSize, setRailSize] = useState<number>(() => getRailWidth())
  const [inspectorSize, setInspectorSize] = useState<number>(() => getInspectorWidth())

  // Persist collapse state on change (restart fidelity). The setters are exposed raw
  // (App flips them directly, e.g. picking Grid re-opens the inspector), so a value
  // effect catches every path.
  useEffect(() => persistRailCollapsed(railCollapsed), [railCollapsed])
  useEffect(() => persistInspectorCollapsed(inspectorCollapsed), [inspectorCollapsed])

  const railDragRef = useRef<{ startX: number; startW: number } | null>(null)
  const startRailDrag = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      railDragRef.current = { startX: e.clientX, startW: railSize }
      let last = railSize
      const onMove = (ev: MouseEvent): void => {
        if (!railDragRef.current) return
        last = clampRailWidth(railDragRef.current.startW + (ev.clientX - railDragRef.current.startX))
        setRailSize(last)
      }
      const onUp = (): void => {
        railDragRef.current = null
        persistRailWidth(last)
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    [railSize],
  )

  const inspectorDragRef = useRef<{ startX: number; startW: number } | null>(null)
  const startInspectorDrag = useCallback(
    (e: React.MouseEvent): void => {
      e.preventDefault()
      inspectorDragRef.current = { startX: e.clientX, startW: inspectorSize }
      let last = inspectorSize
      const onMove = (ev: MouseEvent): void => {
        if (!inspectorDragRef.current) return
        // Inspector hugs the right edge: dragging its handle left grows it.
        last = clampInspectorWidth(inspectorDragRef.current.startW - (ev.clientX - inspectorDragRef.current.startX))
        setInspectorSize(last)
      }
      const onUp = (): void => {
        inspectorDragRef.current = null
        persistInspectorWidth(last)
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', onUp)
      }
      document.addEventListener('mousemove', onMove)
      document.addEventListener('mouseup', onUp)
    },
    [inspectorSize],
  )

  const nudgeRail = useCallback(
    (e: React.KeyboardEvent): void => {
      const STEP = 8
      let next: number | null = null
      if (e.key === 'ArrowLeft') next = railSize - STEP
      else if (e.key === 'ArrowRight') next = railSize + STEP
      else if (e.key === 'Home') next = RAIL_WIDTH_MIN
      else if (e.key === 'End') next = RAIL_WIDTH_MAX
      if (next === null) return
      e.preventDefault()
      const w = clampRailWidth(next)
      setRailSize(w)
      persistRailWidth(w)
    },
    [railSize],
  )

  const nudgeInspector = useCallback(
    (e: React.KeyboardEvent): void => {
      const STEP = 8
      let next: number | null = null
      // Left grows the right-hugging inspector; right shrinks it.
      if (e.key === 'ArrowLeft') next = inspectorSize + STEP
      else if (e.key === 'ArrowRight') next = inspectorSize - STEP
      else if (e.key === 'Home') next = INSPECTOR_WIDTH_MIN
      else if (e.key === 'End') next = INSPECTOR_WIDTH_MAX
      if (next === null) return
      e.preventDefault()
      const w = clampInspectorWidth(next)
      setInspectorSize(w)
      persistInspectorWidth(w)
    },
    [inspectorSize],
  )

  const railWidth = railCollapsed ? SIDEBAR_COLLAPSED_WIDTH : railSize
  const inspectorWidth = inspectorCollapsed ? SIDEBAR_COLLAPSED_WIDTH : inspectorSize

  return {
    railCollapsed,
    setRailCollapsed,
    inspectorCollapsed,
    setInspectorCollapsed,
    railSize,
    inspectorSize,
    railWidth,
    inspectorWidth,
    startRailDrag,
    startInspectorDrag,
    nudgeRail,
    nudgeInspector,
  }
}
