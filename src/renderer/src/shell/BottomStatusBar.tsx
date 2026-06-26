import { ChevronUpIcon, ReloadIcon } from '../ui/icons'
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
    <div className={s['status-bar']} data-testid="status-bar">
      <div className={s['status-bar__bar']} style={{ height: STATUS_BAR_HEIGHT }}>
      <button
        className={cx(s['status-bar__item'], s['status-bar__governor-btn'])}
        onClick={p.onToggle}
        aria-expanded={p.expanded}
        title="Memory governor — click for details"
      >
        <span className={s['status-bar__governor-dot']} style={{ background: p.governorEnabled ? 'var(--status-loading)' : 'var(--faint)' }} />
        Gov <span className={s['status-bar__number']}>{p.live}/{p.total}</span> awake
        <ChevronUpIcon size={11} className={cx(s['status-bar__governor-chevron'], p.expanded && s['status-bar__governor-chevron--open'])} />
      </button>

      {p.failed > 0 && (
        <button className={s['status-bar__relaunch']} onClick={p.onRelaunchFailed}>
          <ReloadIcon size={11} /> Relaunch {p.failed} failed
        </button>
      )}

      <span className={s['status-bar__security']}>{p.failClosed ? 'Fail-closed' : 'Fail-open'}</span>
      <span className={s['status-bar__security']}>WebRTC {p.webrtcGuard ? 'off' : 'on'}</span>

      <span className={s['status-bar__spacer']} />
      <span className={s['status-bar__divider']} />

      {/* CPU / RAM — live + non-deterministic; data-novisual hides them in the
          visual spec (the global hideStats() rule), matching the toolbar stat. */}
      <span className={cx(s['status-bar__item'], s['status-bar__mono'])} data-novisual>
        CPU <span className={s['status-bar__strong']}>{p.stats.cpuPercent.toFixed(1)}%</span>
      </span>
      <span className={cx(s['status-bar__item'], s['status-bar__mono'])} data-novisual>
        RAM <span className={s['status-bar__strong']}>{p.stats.ramMb.toFixed(0)}MB</span>
        <span className={s['status-bar__ram-bar']}>
          <span className={s['status-bar__ram-fill']} style={{ width: `${ramPct}%` }} />
        </span>
      </span>
      </div>

      {/* Governor detail — a single dot-separated stat row that grows the bar
          (design: Panoptly Workspace status bar, expanded governor). */}
      {p.expanded && (
        <div className={s['status-bar__governor-expand']} style={{ height: GOV_PANEL_HEIGHT }}>
          <span>{parked} auto-parked (LRU)</span>
          <span className={s['status-bar__governor-sep']}>·</span>
          <span>Max awake: <b className={s['status-bar__governor-val']}>{p.maxAwakeCells}</b></span>
          <span className={s['status-bar__governor-sep']}>·</span>
          <span>RAM budget: <b className={s['status-bar__governor-val']}>{ramGb} GB</b></span>
          <span className={s['status-bar__governor-sep']}>·</span>
          <span>Fail-closed proxying: <b className={p.failClosed ? s['status-bar__governor--on'] : s['status-bar__governor-val']}>{p.failClosed ? 'ON' : 'OFF'}</b></span>
          <span className={s['status-bar__governor-sep']}>·</span>
          <span>WebRTC guard: <b className={p.webrtcGuard ? s['status-bar__governor--on'] : s['status-bar__governor-val']}>{p.webrtcGuard ? 'ON' : 'OFF'}</b></span>
        </div>
      )}
    </div>
  )
}
