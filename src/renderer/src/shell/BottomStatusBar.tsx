import { RotateCw, ChevronUp } from 'lucide-react'
import { cx } from '../ui'
import { STATUS_BAR_HEIGHT, GOV_PANEL_HEIGHT } from '../../../shared/constants'
import type { StatsPayload } from '../../../shared/types'
import s from './bottomstatusbar.module.css'

export interface BottomStatusBarProps {
  stats: StatsPayload
  /** Awake (live) cells. */
  live: number
  /** Total cells (live + parked). */
  total: number
  /** Failed cells (dead / error / crashed). */
  failed: number
  governorEnabled: boolean
  /** Governor cap on awake cells (Settings → Memory governor). */
  maxAwakeCells: number
  /** OFF proxy-fallback-direct → fail-closed; ON → fail-open. */
  failClosed: boolean
  /** disableWebRtc → the WebRTC leak guard is on. */
  webrtcGuard: boolean
  /** Soft RAM budget (MB) for the mini bar fill; 0 = a default scale. */
  ramBudgetMb: number
  onRelaunchFailed: () => void
  /** Memory-governor detail panel expanded inline (status bar grown). */
  expanded: boolean
  onToggle: () => void
}

export function BottomStatusBar(p: BottomStatusBarProps): JSX.Element {
  const budget = p.ramBudgetMb > 0 ? p.ramBudgetMb : 4000
  const ramPct = Math.max(0, Math.min(100, (p.stats.ramMb / budget) * 100))

  const parked = Math.max(0, p.total - p.live)
  const ramGb = (budget / 1024).toFixed(0)

  return (
    <div className={s.root} data-testid="status-bar">
      <div className={s.bar} style={{ height: STATUS_BAR_HEIGHT }}>
      <button
        className={cx(s.item, s.govBtn)}
        onClick={p.onToggle}
        aria-expanded={p.expanded}
        title="Memory governor — click for details"
      >
        <span className={s.govDot} style={{ background: p.governorEnabled ? 'var(--status-loading)' : 'var(--faint)' }} />
        Gov <span className={s.num}>{p.live}/{p.total}</span> awake
        <ChevronUp size={11} className={cx(s.govChevron, p.expanded && s.govChevronOpen)} />
      </button>

      {p.failed > 0 && (
        <button className={s.relaunch} onClick={p.onRelaunchFailed}>
          <RotateCw size={11} /> Relaunch {p.failed} failed
        </button>
      )}

      <span className={s.sec}>{p.failClosed ? 'Fail-closed' : 'Fail-open'}</span>
      <span className={s.sec}>WebRTC {p.webrtcGuard ? 'off' : 'on'}</span>

      <span className={s.spacer} />
      <span className={s.divider} />

      {/* CPU / RAM — live + non-deterministic; data-novisual hides them in the
          visual spec (the global hideStats() rule), matching the toolbar stat. */}
      <span className={cx(s.item, s.mono)} data-novisual>
        CPU <span className={s.strong}>{p.stats.cpuPercent.toFixed(1)}%</span>
      </span>
      <span className={cx(s.item, s.mono)} data-novisual>
        RAM <span className={s.strong}>{p.stats.ramMb.toFixed(0)}MB</span>
        <span className={s.ramBar}>
          <span className={s.ramFill} style={{ width: `${ramPct}%` }} />
        </span>
      </span>
      </div>

      {/* Governor detail — a single dot-separated stat row that grows the bar
          (design: Panoptly Workspace status bar, expanded governor). */}
      {p.expanded && (
        <div className={s.govExpand} style={{ height: GOV_PANEL_HEIGHT }}>
          <span>{parked} auto-parked (LRU)</span>
          <span className={s.govSep}>·</span>
          <span>Max awake: <b className={s.govVal}>{p.maxAwakeCells}</b></span>
          <span className={s.govSep}>·</span>
          <span>RAM budget: <b className={s.govVal}>{ramGb} GB</b></span>
          <span className={s.govSep}>·</span>
          <span>Fail-closed proxying: <b className={p.failClosed ? s.govOn : s.govVal}>{p.failClosed ? 'ON' : 'OFF'}</b></span>
          <span className={s.govSep}>·</span>
          <span>WebRTC guard: <b className={p.webrtcGuard ? s.govOn : s.govVal}>{p.webrtcGuard ? 'ON' : 'OFF'}</b></span>
        </div>
      )}
    </div>
  )
}
