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
    return window.panoptly.on.gridStateUpdate((g) => {
      setGridState(g)
      // Prune nav state for slots that no longer hold a LIVE cell. Nav state is
      // never explicitly cleared by main, so without this a new placeholder (or
      // any cell) reusing a freed slot inherits the previous occupant's URL —
      // shown in the table / live-search / import sheet, while the inspector
      // reads the cell itself and correctly shows none. Only a live cell owns a
      // nav state; placeholder / parked cells carry their URL on the cell.
      setNavStates((prev) => {
        if (prev.size === 0) return prev
        const liveSlots = new Set(g.cells.filter((c) => c.state === 'live').map((c) => c.slotIndex))
        let changed = false
        const next = new Map(prev)
        for (const slot of next.keys()) {
          if (!liveSlots.has(slot)) {
            next.delete(slot)
            changed = true
          }
        }
        return changed ? next : prev
      })
    })
  }, [])

  useEffect(
    () => window.panoptly.on.cellNavState((d) => setNavStates((prev) => new Map(prev).set(d.slotIndex, d))),
    [],
  )

  useEffect(
    () =>
      window.panoptly.on.cellProxyVerified((d) =>
        setProxyVerified((prev) => {
          const next = new Map(prev)
          // H-2: a `cleared` signal drops the slot's stale verdict so the inspector
          // reverts to "Verifying…" (a no-entry slot) instead of showing the previous
          // cell's badge until the new verify lands. A real result overwrites as before.
          if (d.cleared) next.delete(d.slotIndex)
          else next.set(d.slotIndex, d)
          return next
        }),
      ),
    [],
  )

  useEffect(() => window.panoptly.on.parkedTrayUpdate((d) => setParkedCells(d.cells)), [])

  return { gridState, navStates, proxyVerified, parkedCells }
}
