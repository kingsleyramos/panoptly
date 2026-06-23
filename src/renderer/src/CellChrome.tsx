import { useState } from 'react'
import {
  RotateCw,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  X,
  MoreHorizontal,
  ShieldCheck,
  ShieldAlert,
  Shield,
} from 'lucide-react'
import {
  IconButton,
  Pill,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  cx,
} from './ui'
import { ProxyEditDialog } from './surfaces/ProxyEditDialog'
import { STATUS_VAR } from './lib/cellStatus'
import { getProxyErrorLabel } from './lib/proxyErrorMessages'
import { CELL_CHROME_HEIGHT } from '../../shared/constants'
import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  CellStatus,
  ReloadMode,
  CellLabelMode,
} from '../../shared/types'
import s from './cellchrome.module.css'

export interface CellChromeProps {
  slotIndex: number
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  browserStatus?: CellStatus
  loadError?: { code: number; description: string }
  muted: boolean
  hasProxy: boolean
  proxyRaw?: string
  soloed?: boolean
  mirroring?: boolean
  isLeader?: boolean
  onMakeLeader?: () => void
  cellLabel?: CellLabelMode
}

function cellName(slotIndex: number, navState?: CellNavStatePayload): string {
  if (navState?.url) {
    try {
      return new URL(navState.url).hostname || `Cell ${slotIndex + 1}`
    } catch {
      /* fall through */
    }
  }
  return `Cell ${slotIndex + 1}`
}

// Native WebContentsViews paint over DOM, so any popover that opens across a
// cell body must hide the native views while it's open (matches the toolbar).
const hideCellsWhile = (open: boolean): void => {
  void (open ? window.panoptly.hideCells() : window.panoptly.showCells())
}

export default function CellChrome(props: CellChromeProps): JSX.Element {
  const { slotIndex, navState, proxyVerified, browserStatus, muted, hasProxy, proxyRaw, soloed, mirroring, isLeader, onMakeLeader } =
    props
  const [editProxyOpen, setEditProxyOpenRaw] = useState(false)
  const setEditProxyOpen = (open: boolean): void => {
    setEditProxyOpenRaw(open)
    hideCellsWhile(open)
  }

  const cell = window.panoptly.cell
  const reload = (mode: ReloadMode): void => void cell.reload(slotIndex, mode)
  const relaunch = (reuse: boolean): void =>
    void cell.launch(slotIndex, proxyRaw ?? '', navState?.url ?? 'about:blank', reuse)

  const isDead = proxyVerified?.dead === true
  const crashed = browserStatus === 'crashed'
  const statusKey = browserStatus === 'dead' ? 'error' : browserStatus ?? 'idle'
  const dotColor = isDead ? 'var(--faint)' : STATUS_VAR[statusKey] ?? 'var(--status-idle)'

  const proxyTip = isDead
    ? `Proxy down: ${getProxyErrorLabel(proxyVerified)} — click to re-verify`
    : proxyVerified && !crashed
      ? `Verified ${proxyVerified.ip} · ${proxyVerified.geo} — click to re-verify`
      : 'Verifying proxy… click to re-verify'

  return (
    <div className={s.chrome} style={{ height: CELL_CHROME_HEIGHT }} onContextMenu={(e) => e.preventDefault()}>
      <span
        className={cx(s.dot, statusKey === 'loading' && s.dotPulse)}
        style={{ background: dotColor }}
        role="img"
        aria-label={`Browser status: ${statusKey}`}
        data-status={statusKey}
      />
      <span className={s.name} title={navState?.url}>
        {cellName(slotIndex, navState)}
      </span>

      {mirroring &&
        (isLeader ? (
          <Pill className={s.role} variant="solid" color="var(--accent-strong)">
            LEADER
          </Pill>
        ) : (
          <button className={s.syncBtn} onClick={onMakeLeader} aria-label={`Make cell ${slotIndex + 1} the mirror leader`}>
            SYNC
          </button>
        ))}

      <span className={s.spacer} />

      <div className={s.actions}>
        {hasProxy && (
          <Tooltip content={proxyTip}>
            <IconButton
              size="sm"
              aria-label={isDead ? 'Retry proxy verification' : 'Re-verify proxy'}
              className={cx(isDead ? s.bad : proxyVerified && !crashed ? s.ok : s.pending)}
              onClick={() => void cell.verify(slotIndex)}
            >
              {isDead ? <ShieldAlert size={15} /> : proxyVerified && !crashed ? <ShieldCheck size={15} /> : <Shield size={15} />}
            </IconButton>
          </Tooltip>
        )}

        <Tooltip content={navState?.isLoading ? 'Stop' : 'Reload'}>
          <IconButton
            size="sm"
            aria-label={navState?.isLoading ? 'Stop loading' : 'Reload'}
            disabled={crashed}
            onClick={() => reload('normal')}
          >
            <RotateCw size={15} />
          </IconButton>
        </Tooltip>

        <Tooltip content={soloed ? 'Exit solo' : 'Solo (expand this cell)'}>
          <IconButton
            size="sm"
            active={soloed}
            aria-label={soloed ? 'Exit solo' : 'Solo cell'}
            onClick={() => void cell.solo(soloed ? null : slotIndex)}
          >
            {soloed ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </IconButton>
        </Tooltip>

        <Tooltip content={muted ? 'Unmute' : 'Mute'}>
          <IconButton
            size="sm"
            active={muted}
            aria-label={muted ? 'Unmute this cell' : 'Mute this cell'}
            onClick={() => void cell.setMuted(slotIndex, !muted)}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </IconButton>
        </Tooltip>

        <Menu onOpenChange={hideCellsWhile}>
          <MenuTrigger asChild>
            <IconButton size="sm" aria-label="More actions">
              <MoreHorizontal size={15} />
            </IconButton>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem onSelect={() => reload('hard')}>Hard reload (ignore cache)</MenuItem>
            <MenuItem onSelect={() => reload('hard-clear-cookies')}>Hard reload + clear cookies</MenuItem>
            <MenuItem onSelect={() => reload('clear-all')}>Clear all site data</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={() => relaunch(false)}>Relaunch (fresh session)</MenuItem>
            <MenuItem onSelect={() => relaunch(true)}>Relaunch (reuse session)</MenuItem>
            <MenuSeparator />
            <MenuItem disabled={!navState?.canGoBack} onSelect={() => void cell.navigateBack(slotIndex)}>
              Back
            </MenuItem>
            <MenuItem disabled={!navState?.canGoForward} onSelect={() => void cell.navigateForward(slotIndex)}>
              Forward
            </MenuItem>
            <MenuItem onSelect={() => void cell.openDevTools(slotIndex)}>Open DevTools</MenuItem>
            {hasProxy && <MenuItem onSelect={() => setEditProxyOpen(true)}>Edit proxy…</MenuItem>}
          </MenuContent>
        </Menu>

        <Tooltip content="Close cell">
          <IconButton size="sm" aria-label="Close cell" onClick={() => void cell.close(slotIndex)}>
            <X size={15} />
          </IconButton>
        </Tooltip>
      </div>

      <ProxyEditDialog
        open={editProxyOpen}
        slotIndex={slotIndex}
        currentProxy={proxyRaw ?? ''}
        onApply={(p) => void cell.launch(slotIndex, p, navState?.url ?? 'about:blank', false)}
        onClose={() => setEditProxyOpen(false)}
      />
    </div>
  )
}
