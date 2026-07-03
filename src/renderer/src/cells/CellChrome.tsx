import { ArrowLeftIcon, ArrowRightIcon, CloseIcon, MuteIcon, ParkIcon, ReloadIcon, SoloIcon, UnmuteIcon, UnsoloIcon, WarningIcon } from '../ui/icons'
import { Tooltip, cx } from '../ui'
import { STATUS_VAR } from '../lib/cellStatus'
import { cellName } from '../lib/cellName'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus, ReloadMode } from '../../../shared/types'
import './cellchrome.css'

export interface CellChromeProps {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  browserStatus?: CellStatus
  muted: boolean
  hasProxy: boolean
  soloed?: boolean
  /** Mirror mode active for this (live) cell. */
  mirroring?: boolean
  /** This cell is the mirror leader (drives the others); else it's a follower. */
  isLeader?: boolean
  /** Cell label / persona (e.g. the proxy nickname). Falls back to the cell
   *  number when absent — the design shows the persona, not the page hostname. */
  label?: string
  /** Proxy enforcement on — a configured-but-direct leak is loud red, not amber. */
  proxyEnforce?: boolean
  /** Controls the fallback name when the cell has no user-set label. */
  newCellLabelMode?: 'number' | 'dash'
  /** Frozen default name (position # at creation) — the 'number'-mode fallback. */
  defaultName?: string
  /** This cell is parked (suspended): the status dot becomes a ⏸ pause icon, the
   *  leak badges + the live action row are suppressed (the parked card carries
   *  Activate / Delete). */
  parked?: boolean
  /** This cell has no browser yet (a configured-but-not-launched placeholder):
   *  Reload / Solo / Mute / Park don't apply (there's no live process), so only
   *  Close renders — it's the only affordance to remove an unwanted placeholder. */
  placeholder?: boolean
}

/**
 * Cell header chrome — realigned to the prototype: a glowing status dot, the
 * cell nick (defaults to the page hostname), real-IP leak badges + a session
 * badge, and a minimal row of inline action icons (reload / solo / mute / park
 * / close). Reload-modes, re-verify, relaunch, edit-proxy and promote-to-leader
 * live in the inspector; the mirror leader/follower ring lives on the tile.
 */

export default function CellChrome(props: CellChromeProps): JSX.Element {
  const { slotIndex, navState, proxyVerified, browserStatus, muted, hasProxy, soloed, mirroring, isLeader, label, proxyEnforce, newCellLabelMode, defaultName, parked, placeholder } = props
  const cell = window.panoptly.cell
  const reload = (mode: ReloadMode): void => void cell.reload(slotIndex, mode)

  const isDead = proxyVerified?.dead === true
  const crashed = browserStatus === 'crashed'
  const statusKey = browserStatus === 'dead' ? 'error' : browserStatus ?? 'idle'
  const dotColor = isDead ? 'var(--status-dead)' : STATUS_VAR[statusKey] ?? 'var(--status-idle)'
  // Design: live and loading dots pulse; idle (gray) shows no glow.
  const dotPulsing = statusKey === 'live' || statusKey === 'loading'
  const dotGlow = statusKey === 'idle' ? 'none' : `0 0 7px ${dotColor}`

  // Real-IP leak signalling. A configured-but-direct cell is a real leak: it
  // reads loud red only when Proxy enforcement is on (per the design), else a
  // quiet amber label. An intentional no-proxy cell isn't flagged here at all —
  // its exit IP already shows (red-tinted) in the footer, so this badge would
  // just repeat it; the chrome badge is reserved for the case that matters
  // (a proxy is configured but isn't actually masking traffic).
  const direct = proxyVerified?.direct === true
  const realIp = proxyVerified?.ip
  const configuredLeak = hasProxy && direct && !isDead
  // A parked cell has no live connection, so the real-IP leak badges don't apply.
  const leakLoud = !parked && configuredLeak && !!proxyEnforce
  const leakQuiet = !parked && configuredLeak && !proxyEnforce
  const leakQuietTitle = 'Proxy leak: this cell has a proxy but is exposing your real IP. Enable proxy enforcement to flag it loudly.'

  return (
    <div className={cx('cell-chrome', leakLoud && 'cell-chrome__chrome-alert')} onContextMenu={(e) => e.preventDefault()}>
      {parked ? (
        <span className="cell-chrome__park-glyph" role="img" aria-label="Parked">
          <ParkIcon size={12} />
        </span>
      ) : (
        <span
          className={cx('cell-chrome__dot', dotPulsing && 'cell-chrome__dot--pulse')}
          style={{ background: dotColor, boxShadow: dotGlow }}
          role="img"
          aria-label={`Browser status: ${statusKey}`}
          data-status={statusKey}
        />
      )}
      <span className="cell-chrome__name" title={navState?.url}>
        {cellName(slotIndex, label, newCellLabelMode, defaultName)}
      </span>

      {mirroring && (
        <span
          className={cx('cell-chrome__role', isLeader ? 'cell-chrome__role--leader' : 'cell-chrome__role--sync')}
          title={isLeader ? 'Mirror leader, drives the other cells' : 'Mirror follower, replays the leader'}
        >
          {isLeader ? 'LEADER' : 'FOLLOWER'}
        </span>
      )}

      {leakLoud && (
        <Tooltip content="Proxy leak: exit IP equals your real IP. Traffic is not being masked.">
          <span className="cell-chrome__leak--loud" tabIndex={0} title="Proxy leak: exit IP equals your real IP. Traffic is not being masked.">
            <WarningIcon size={9} /> {realIp}
          </span>
        </Tooltip>
      )}
      {leakQuiet && (
        <Tooltip content={leakQuietTitle}>
          <span className="cell-chrome__leak--quiet" tabIndex={0} title={leakQuietTitle}>
            {realIp}
          </span>
        </Tooltip>
      )}
      <span className="cell-chrome__spacer" />

      {/* A parked cell has no live browser — its actions (Activate / Delete) live
          on the parked card, so the live action row is suppressed here. A
          placeholder (no browser yet either) keeps only Close — Reload / Solo /
          Mute / Park have nothing to act on. */}
      {!parked && (
      <span className="cell-chrome__actions">
        {!placeholder && (
          <>
            <Tooltip content="Back">
              <button className="cell-chrome__icon" aria-label="Go back" disabled={crashed || !navState?.canGoBack} onClick={() => void cell.navigateBack(slotIndex)}>
                <ArrowLeftIcon size={14} />
              </button>
            </Tooltip>
            <Tooltip content="Forward">
              <button className="cell-chrome__icon" aria-label="Go forward" disabled={crashed || !navState?.canGoForward} onClick={() => void cell.navigateForward(slotIndex)}>
                <ArrowRightIcon size={14} />
              </button>
            </Tooltip>
            <Tooltip content={navState?.isLoading ? 'Stop' : 'Reload'}>
              <button className="cell-chrome__icon" aria-label={navState?.isLoading ? 'Stop loading' : 'Reload'} disabled={crashed} onClick={() => reload('normal')}>
                <ReloadIcon size={14} />
              </button>
            </Tooltip>
            <Tooltip content={soloed ? 'Collapse' : 'Expand'}>
              <button className="cell-chrome__icon" aria-label={soloed ? 'Collapse cell' : 'Expand cell'} onClick={() => void cell.solo(soloed ? null : slotIndex)}>
                {soloed ? <UnsoloIcon size={14} /> : <SoloIcon size={14} />}
              </button>
            </Tooltip>
            <Tooltip content={muted ? 'Unmute' : 'Mute'}>
              <button className={cx('cell-chrome__icon', muted && 'cell-chrome__icon--active')} aria-label={muted ? 'Unmute this cell' : 'Mute this cell'} onClick={() => void cell.setMuted(slotIndex, !muted)}>
                {muted ? <MuteIcon size={14} /> : <UnmuteIcon size={14} />}
              </button>
            </Tooltip>
            <Tooltip content="Park (suspend to free memory)">
              <button className={cx('cell-chrome__icon', 'cell-chrome__icon-park')} aria-label="Park this cell" onClick={() => void cell.park(slotIndex)}>
                <ParkIcon size={14} />
              </button>
            </Tooltip>
          </>
        )}
        <Tooltip content="Close cell">
          <button className={cx('cell-chrome__icon', 'cell-chrome__icon-close')} aria-label="Close cell" onClick={() => void cell.close(slotIndex)}>
            <CloseIcon size={14} />
          </button>
        </Tooltip>
      </span>
      )}
    </div>
  )
}
