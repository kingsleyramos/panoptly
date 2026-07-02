import { ChevronUpIcon, ReloadIcon } from '../../ui/icons'
import { cx, Tooltip } from '../../ui'
import { STATUS_BAR_HEIGHT, GOV_PANEL_HEIGHT } from '../../../../shared/constants'
import type { StatsPayload } from '../../../../shared/types'
import './bottomstatusbar.css'

export interface BottomStatusBarProps {
  stats: StatsPayload
  /** Cells with a running browser process (the governor's unit of work). */
  live: number
  /** Total cells (running + parked). */
  total: number
  /** Failed cells (dead / error / crashed). */
  failed: number
  governorEnabled: boolean
  /** Governor cap on running cells (Settings → Memory governor). */
  maxAwakeCells: number
  /** OFF proxy-fallback-direct → fail-closed; ON → fail-open. */
  failClosed: boolean
  /** disableWebRtc → the WebRTC leak guard is on. */
  webrtcGuard: boolean
  /** Configured RAM budget (MB); 0 = not set. */
  ramBudgetMb: number
  onRelaunchFailed: () => void
  /** Memory-governor detail panel expanded inline (status bar grown). */
  expanded: boolean
  onToggle: () => void
}

const FAIL_CLOSED_HELP =
  'Fail-closed: a cell whose proxy fails stays blocked instead of falling back to a direct connection that would expose your real IP. Fail-open would allow that direct fallback. (Settings → Privacy.)'
const WEBRTC_HELP =
  'WebRTC guard: stops WebRTC from revealing your real IP around the proxy. (Settings → Privacy.)'

export function BottomStatusBar(p: BottomStatusBarProps): JSX.Element {
  // The RAM bar fills against the configured budget, or a 4 GB scale if none is set.
  const barScaleMb = p.ramBudgetMb > 0 ? p.ramBudgetMb : 4000
  const ramPct = Math.max(0, Math.min(100, (p.stats.ramMb / barScaleMb) * 100))
  const parked = Math.max(0, p.total - p.live)

  return (
    <div className="status-bar" data-testid="status-bar">
      <div className="status-bar__bar" style={{ height: STATUS_BAR_HEIGHT }}>
        <button
          className={cx('status-bar__item', 'status-bar__governor-btn')}
          onClick={p.onToggle}
          aria-expanded={p.expanded}
          title="Memory: how many cells are running. Click for the memory-governor details."
        >
          <span
            className="status-bar__governor-dot"
            style={{ background: p.governorEnabled ? 'var(--status-loading)' : 'var(--faint)' }}
          />
          Cells:{' '}
          <span className="status-bar__number">
            {p.live}
            {p.governorEnabled ? `/${p.maxAwakeCells}` : ''}
          </span>{' '}
          running
          <ChevronUpIcon size={11} className={cx('status-bar__governor-chevron', p.expanded && 'status-bar__governor-chevron--open')} />
        </button>

        {p.failed > 0 && (
          <button className="status-bar__relaunch" onClick={p.onRelaunchFailed}>
            <ReloadIcon size={11} /> Relaunch {p.failed} failed
          </button>
        )}

        <Tooltip content={FAIL_CLOSED_HELP}>
          <span className="status-bar__security" tabIndex={0}>{p.failClosed ? 'Fail-closed' : 'Fail-open'}</span>
        </Tooltip>
        <Tooltip content={WEBRTC_HELP}>
          <span className="status-bar__security" tabIndex={0}>WebRTC guard {p.webrtcGuard ? 'on' : 'off'}</span>
        </Tooltip>

        <span className="status-bar__spacer" />
        <span className="status-bar__divider" />

        {/* CPU / RAM — live + non-deterministic; data-novisual hides them in the
            visual spec (the global hideStats() rule), matching the toolbar stat. */}
        <span className={cx('status-bar__item', 'status-bar__mono')} data-novisual>
          CPU <span className="status-bar__strong">{p.stats.cpuPercent.toFixed(1)}%</span>
        </span>
        <span className={cx('status-bar__item', 'status-bar__mono')} data-novisual>
          RAM <span className="status-bar__strong">{p.stats.ramMb.toFixed(0)}MB</span>
          <span className="status-bar__ram-bar">
            <span className="status-bar__ram-fill" style={{ width: `${ramPct}%` }} />
          </span>
        </span>
      </div>

      {/* Memory-governor detail — a dot-separated row that grows the bar. Shows
          real, configured values; nothing is invented when the governor is off. */}
      {p.expanded && (
        <div className="status-bar__governor-expand" style={{ height: GOV_PANEL_HEIGHT }}>
          {p.governorEnabled ? (
            <>
              <span>Memory governor <b className="status-bar__governor--on">on</b></span>
              <span className="status-bar__governor-sep">·</span>
              <span>Max running: <b className="status-bar__governor-val">{p.maxAwakeCells}</b></span>
              {p.ramBudgetMb > 0 && (
                <>
                  <span className="status-bar__governor-sep">·</span>
                  <span>RAM budget: <b className="status-bar__governor-val">{(p.ramBudgetMb / 1024).toFixed(1)} GB</b></span>
                </>
              )}
              {parked > 0 && (
                <>
                  <span className="status-bar__governor-sep">·</span>
                  <span><b className="status-bar__governor-val">{parked}</b> parked</span>
                </>
              )}
            </>
          ) : (
            <>
              <span>Memory governor <b className="status-bar__governor-val">off</b></span>
              {parked > 0 && (
                <>
                  <span className="status-bar__governor-sep">·</span>
                  <span><b className="status-bar__governor-val">{parked}</b> parked</span>
                </>
              )}
              <span className="status-bar__governor-sep">·</span>
              <span>Turn it on in Settings to cap running cells and auto-park the oldest when memory runs high.</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}
