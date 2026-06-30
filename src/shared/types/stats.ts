/** Total CPU and RAM across all Electron processes, summed from app.getAppMetrics(). */
export interface StatsPayload {
  cpuPercent: number
  ramMb: number
}

/** App RAM crossed the user's warning threshold (memRamWarnMb), or the governor
 *  auto-parked a cell to ease memory pressure. */
export interface MemWarningPayload {
  ramMb: number
  thresholdMb: number
  /** Set when the governor just parked a cell (vs a passive warning). */
  autoParked?: boolean
}

/** Per-cell resource use, sampled from the cell's OS process via app.getAppMetrics(). */
export interface CellStat {
  slotIndex: number
  ramMb: number
  cpuPercent: number
}
export interface CellStatsPayload {
  stats: CellStat[]
}
