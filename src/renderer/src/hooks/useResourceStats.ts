import { useEffect, useState } from 'react'
import type { StatsPayload } from '../../../shared/types'

export interface ResourceStats {
  /** App-wide CPU% / RAM (the bottom status bar). */
  stats: StatsPayload
  /** Per-cell CPU% / RAM keyed by slot (the optional table stat columns + inspector). */
  cellStats: Map<number, { ramMb: number; cpuPercent: number }>
}

/** App-wide + per-cell CPU/RAM, streamed from the main process on the stats tick. */
export function useResourceStats(): ResourceStats {
  const [stats, setStats] = useState<StatsPayload>({ cpuPercent: 0, ramMb: 0 })
  const [cellStats, setCellStats] = useState<Map<number, { ramMb: number; cpuPercent: number }>>(new Map())

  useEffect(() => window.panoptly.on.statsUpdate((d) => setStats(d)), [])
  useEffect(
    () =>
      window.panoptly.on.cellStatsUpdate((d) =>
        setCellStats(
          new Map(d.stats.map((s) => [s.slotIndex, { ramMb: s.ramMb, cpuPercent: s.cpuPercent }])),
        ),
      ),
    [],
  )

  return { stats, cellStats }
}
