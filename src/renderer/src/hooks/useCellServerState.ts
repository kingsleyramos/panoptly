import { useEffect, useState } from 'react'
import type {
  GridStatePayload,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  ParkedCellInfo,
} from '../../../shared/types'

export interface CellServerState {
  /** Grid layout (rows/cols/gap) + the packed cells, as main lays them out. */
  gridState: GridStatePayload
  /** Per-cell navigation state (URL / title / can-go-back…), keyed by slot. */
  navStates: Map<number, CellNavStatePayload>
  /** Per-cell proxy-verification results (exit IP / geo / latency), keyed by slot. */
  proxyVerified: Map<number, CellProxyVerifiedPayload>
  /** The parked (suspended) cells. */
  parkedCells: ParkedCellInfo[]
}

/**
 * The cell state owned by the main process, mirrored into the renderer over IPC:
 * the grid + cells, per-cell nav state and proxy-verification results, and the
 * parked list. This hook owns that state and its subscriptions; the renderer only
 * reads it (every mutation goes back through `window.panoptly.*` IPC).
 */
export function useCellServerState(initialGrid: GridStatePayload): CellServerState {
  const [gridState, setGridState] = useState<GridStatePayload>(initialGrid)
  const [navStates, setNavStates] = useState<Map<number, CellNavStatePayload>>(new Map())
  const [proxyVerified, setProxyVerified] = useState<Map<number, CellProxyVerifiedPayload>>(new Map())
  const [parkedCells, setParkedCells] = useState<ParkedCellInfo[]>([])

  useEffect(() => {
    window.panoptly.getGridState().then(setGridState)
    return window.panoptly.on.gridStateUpdate(setGridState)
  }, [])

  useEffect(
    () => window.panoptly.on.cellNavState((d) =>
      // PERF-R3: skip the Map clone + re-render when the value is already equal.
      setNavStates((prev) => prev.get(d.slotIndex) === d ? prev : new Map(prev).set(d.slotIndex, d))
    ),
    [],
  )

  useEffect(
    () => window.panoptly.on.cellProxyVerified((d) =>
      setProxyVerified((prev) => prev.get(d.slotIndex) === d ? prev : new Map(prev).set(d.slotIndex, d))
    ),
    [],
  )

  useEffect(() => window.panoptly.on.parkedTrayUpdate((d) => setParkedCells(d.cells)), [])

  return { gridState, navStates, proxyVerified, parkedCells }
}
