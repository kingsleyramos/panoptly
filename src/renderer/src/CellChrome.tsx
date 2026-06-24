import { RotateCw, Maximize2, Minimize2, Volume2, VolumeX, X, Pause, AlertTriangle } from 'lucide-react'
import { Tooltip, cx } from './ui'
import { STATUS_VAR } from './lib/cellStatus'
import type { CellNavStatePayload, CellProxyVerifiedPayload, CellStatus, ReloadMode } from '../../shared/types'
import s from './cellchrome.module.css'

export interface CellChromeProps {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  browserStatus?: CellStatus
  muted: boolean
  hasProxy: boolean
  /** Session mode for the badge (persistent = cookies kept; fresh = clean). */
  persistent?: boolean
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
}

/**
 * Cell header chrome — realigned to the prototype: a glowing status dot, the
 * cell nick (defaults to the page hostname), real-IP leak badges + a session
 * badge, and a minimal row of inline action icons (reload / solo / mute / park
 * / close). Reload-modes, re-verify, relaunch, edit-proxy and promote-to-leader
 * live in the inspector; the mirror leader/follower ring lives on the tile.
 */
/**
 * The cell's display name: its label / persona when set, otherwise the cell
 * number ("01", "02", …) — per the design (the page hostname lives in the
 * footer / title, not the name). A no-label, no-proxy launch reads "01".
 */
function cellName(slotIndex: number, label?: string): string {
  const l = label?.trim()
  return l || String(slotIndex + 1).padStart(2, '0')
}

export default function CellChrome(props: CellChromeProps): JSX.Element {
  const { slotIndex, navState, proxyVerified, browserStatus, muted, hasProxy, persistent, soloed, mirroring, isLeader, label, proxyEnforce } = props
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
  // quiet amber label. A no-proxy cell (the user chose direct) stays quiet amber.
  const direct = proxyVerified?.direct === true
  const realIp = proxyVerified?.ip
  const configuredLeak = hasProxy && direct && !isDead
  const leakLoud = configuredLeak && !!proxyEnforce
  const leakQuiet = (configuredLeak && !proxyEnforce) || (!hasProxy && direct)
  const leakQuietTitle = configuredLeak
    ? 'Direct connection — real IP exposed. Enable proxy enforcement to flag it loudly.'
    : 'No proxy — connecting via your real IP'

  return (
    <div className={cx(s.chrome, leakLoud && s.chromeAlert)} onContextMenu={(e) => e.preventDefault()}>
      <span
        className={cx(s.dot, dotPulsing && s.dotPulse)}
        style={{ background: dotColor, boxShadow: dotGlow }}
        role="img"
        aria-label={`Browser status: ${statusKey}`}
        data-status={statusKey}
      />
      <span className={s.name} title={navState?.url}>
        {cellName(slotIndex, label)}
      </span>

      {mirroring && (
        <span
          className={cx(s.role, isLeader ? s.roleLeader : s.roleSync)}
          title={isLeader ? 'Mirror leader — drives the other cells' : 'Mirror follower — replays the leader'}
        >
          {isLeader ? 'LEADER' : 'SYNC'}
        </span>
      )}

      {leakLoud && (
        <span className={s.leakLoud} title="Proxy not in use — leaking your real IP">
          <AlertTriangle size={9} /> {realIp}
        </span>
      )}
      {leakQuiet && (
        <span className={s.leakQuiet} title={leakQuietTitle}>
          {realIp}
        </span>
      )}
      {persistent !== undefined && (
        <span
          className={cx(s.session, persistent ? s.sessPersist : s.sessFresh)}
          title={persistent ? 'Persistent session — cookies kept between launches' : 'Ephemeral session — cookies wiped when the cell closes'}
        >
          {persistent ? 'PERSIST' : 'EPHEMERAL'}
        </span>
      )}

      <span className={s.spacer} />

      <span className={s.actions}>
        <Tooltip content={navState?.isLoading ? 'Stop' : 'Reload'}>
          <button className={s.icon} aria-label={navState?.isLoading ? 'Stop loading' : 'Reload'} disabled={crashed} onClick={() => reload('normal')}>
            <RotateCw size={14} />
          </button>
        </Tooltip>
        <Tooltip content={soloed ? 'Exit solo' : 'Solo view'}>
          <button className={s.icon} aria-label={soloed ? 'Exit solo' : 'Solo cell'} onClick={() => void cell.solo(soloed ? null : slotIndex)}>
            {soloed ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </Tooltip>
        <Tooltip content={muted ? 'Unmute' : 'Mute'}>
          <button className={cx(s.icon, muted && s.iconActive)} aria-label={muted ? 'Unmute this cell' : 'Mute this cell'} onClick={() => void cell.setMuted(slotIndex, !muted)}>
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
        </Tooltip>
        <Tooltip content="Park (suspend to free memory)">
          <button className={cx(s.icon, s.iconPark)} aria-label="Park this cell" onClick={() => void cell.park(slotIndex)}>
            <Pause size={14} />
          </button>
        </Tooltip>
        <Tooltip content="Close cell">
          <button className={cx(s.icon, s.iconClose)} aria-label="Close cell" onClick={() => void cell.close(slotIndex)}>
            <X size={14} />
          </button>
        </Tooltip>
      </span>
    </div>
  )
}
