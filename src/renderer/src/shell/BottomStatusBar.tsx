import { RotateCw } from 'lucide-react'
import { cx } from '../ui'
import { STATUS_BAR_HEIGHT } from '../../../shared/constants'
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
  /** OFF proxy-fallback-direct → fail-closed; ON → fail-open. */
  failClosed: boolean
  /** disableWebRtc → the WebRTC leak guard is on. */
  webrtcGuard: boolean
  /** Soft RAM budget (MB) for the mini bar fill; 0 = a default scale. */
  ramBudgetMb: number
  onRelaunchFailed: () => void
}

export function BottomStatusBar(p: BottomStatusBarProps): JSX.Element {
  const budget = p.ramBudgetMb > 0 ? p.ramBudgetMb : 4000
  const ramPct = Math.max(0, Math.min(100, (p.stats.ramMb / budget) * 100))

  return (
    <div className={s.bar} style={{ height: STATUS_BAR_HEIGHT }} data-testid="status-bar">
      <span className={s.item} title="Awake cells (memory governor)">
        <span className={s.govDot} style={{ background: p.governorEnabled ? 'var(--status-loading)' : 'var(--faint)' }} />
        Gov{' '}
        <span className={s.num}>
          {p.live}/{p.total}
        </span>{' '}
        awake
      </span>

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
  )
}
