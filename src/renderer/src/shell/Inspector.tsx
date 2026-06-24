import { useState } from 'react'
import {
  ChevronRight,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  ChevronDown,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  X,
  Crown,
  Check,
} from 'lucide-react'
import {
  Button,
  IconButton,
  Pill,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  cx,
} from '../ui'
import { ProxyEditDialog } from '../surfaces/ProxyEditDialog'
import { CHROME_HEIGHT } from '../../../shared/constants'
import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  CellStatus,
  EmulationMode,
  ProxyConfig,
} from '../../../shared/types'
import s from './inspector.module.css'

export interface InspectorCell {
  slotIndex: number
  isLive: boolean
  status?: CellStatus
  url?: string
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  proxy?: ProxyConfig
  hasProxy: boolean
  muted: boolean
  soloed: boolean
  isLeader: boolean
}

export interface InspectorProps {
  cell: InspectorCell | null
  mirroring: boolean
  disableWebRtc: boolean
  emulationMode: EmulationMode
  viewportWidth: number
  locationLabel?: string
  onCollapse: () => void
}

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  live: { label: 'LIVE', color: 'var(--status-live)' },
  loading: { label: 'LOADING', color: 'var(--status-loading)' },
  idle: { label: 'IDLE', color: 'var(--status-idle)' },
  dead: { label: 'DEAD', color: 'var(--status-dead)' },
  error: { label: 'ERROR', color: 'var(--status-dead)' },
  crashed: { label: 'CRASHED', color: 'var(--status-crashed)' },
}

export function InspectorReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <button className={s.reopen} style={{ top: CHROME_HEIGHT + 8 }} onClick={onClick} aria-label="Open inspector">
      <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
    </button>
  )
}

function copy(text?: string): void {
  if (text) void navigator.clipboard.writeText(text).catch(() => {})
}

export function Inspector({
  cell,
  mirroring,
  disableWebRtc,
  emulationMode,
  viewportWidth,
  locationLabel,
  onCollapse,
}: InspectorProps): JSX.Element {
  const [editProxyOpen, setEditProxyOpen] = useState(false)
  const c = window.panoptly.cell

  const header = (
    <div className={s.header}>
      <span className={s.headerTitle}>Inspector</span>
      <IconButton size="sm" aria-label="Collapse inspector" onClick={onCollapse}>
        <ChevronRight size={16} />
      </IconButton>
    </div>
  )

  if (!cell || !cell.isLive) {
    return (
      <div className={s.panel} data-testid="inspector">
        {header}
        <div className={s.empty}>Click a live cell to inspect its page, proxy, and identity.</div>
      </div>
    )
  }

  const { slotIndex, status, navState, proxyVerified: pv, proxy, hasProxy, muted, soloed, isLeader } = cell
  const st = STATUS_LABEL[status === 'dead' ? 'error' : status ?? 'idle'] ?? STATUS_LABEL.idle
  const isDead = pv?.dead === true
  const verified = !!pv && !isDead
  const reload = (mode: 'normal' | 'hard'): void => void c.reload(slotIndex, mode)
  const relaunch = (reuse: boolean): void => void c.launch(slotIndex, proxy?.raw ?? '', navState?.url ?? 'about:blank', reuse)

  const checks: Array<{ label: string; ok: boolean }> = [
    { label: 'Traffic proxied', ok: hasProxy && verified },
    { label: 'WebRTC no leak', ok: disableWebRtc },
    { label: 'Geo matches proxy', ok: verified && !!pv?.geo },
    { label: 'Real IP hidden', ok: hasProxy && verified && !pv?.direct },
  ]

  const verifyState = !hasProxy ? 'pending' : isDead ? 'bad' : verified ? 'ok' : 'pending'

  return (
    <div className={s.panel} data-testid="inspector">
      {header}

      {/* Identity + nav */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <span className={s.slot}>SLOT {String(slotIndex + 1).padStart(2, '0')}</span>
          <Pill variant="solid" color={st.color}>
            {st.label}
          </Pill>
        </div>
        <div className={s.name}>{cell.url ? safeHost(cell.url) : `Cell ${slotIndex + 1}`}</div>
        <div className={s.row} style={{ marginTop: 10 }}>
          <Button size="sm" variant="subtle" iconLeft={<ArrowLeft size={15} />} disabled={!navState?.canGoBack} onClick={() => void c.navigateBack(slotIndex)}>
            Back
          </Button>
          <div style={{ display: 'inline-flex', gap: 1 }}>
            <Button size="sm" variant="subtle" iconLeft={<RotateCw size={14} />} onClick={() => reload('normal')}>
              Reload
            </Button>
            <Menu onOpenChange={(o) => void (o ? window.panoptly.hideCells() : window.panoptly.showCells())}>
              <MenuTrigger asChild>
                <IconButton size="sm" aria-label="Reload options">
                  <ChevronDown size={14} />
                </IconButton>
              </MenuTrigger>
              <MenuContent align="end">
                <MenuItem onSelect={() => reload('hard')}>Hard reload (ignore cache)</MenuItem>
                <MenuSeparator />
                <MenuItem onSelect={() => relaunch(false)}>Relaunch (fresh session)</MenuItem>
                <MenuItem onSelect={() => relaunch(true)}>Relaunch (reuse session)</MenuItem>
              </MenuContent>
            </Menu>
          </div>
          <Button size="sm" variant="subtle" iconRight={<ArrowRight size={15} />} disabled={!navState?.canGoForward} onClick={() => void c.navigateForward(slotIndex)}>
            Fwd
          </Button>
        </div>
        <div className={s.row} style={{ marginTop: 6 }}>
          <Button size="sm" variant="subtle" iconLeft={soloed ? <Minimize2 size={14} /> : <Maximize2 size={14} />} onClick={() => void c.solo(soloed ? null : slotIndex)}>
            {soloed ? 'Unsolo' : 'Solo'}
          </Button>
          <Button size="sm" variant="subtle" iconLeft={muted ? <VolumeX size={15} /> : <Volume2 size={15} />} onClick={() => void c.setMuted(slotIndex, !muted)}>
            {muted ? 'Unmute' : 'Mute'}
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<X size={15} />} onClick={() => void c.close(slotIndex)}>
            Close
          </Button>
        </div>
        {mirroring && !isLeader && (
          <Button size="sm" variant="primary" iconLeft={<Crown size={14} />} style={{ marginTop: 8, width: '100%' }} onClick={() => void window.panoptly.mirror.setLeader(slotIndex)}>
            Promote to leader
          </Button>
        )}
      </div>

      {/* Live page */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <span className={s.sectionLabel}>Live page</span>
        </div>
        <button className={s.copyBtn} style={{ color: 'var(--accent)', wordBreak: 'break-all', textAlign: 'left' }} onClick={() => copy(cell.url)}>
          {cell.url || '—'}
        </button>
      </div>

      {/* Proxy verification */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <span className={s.sectionLabel}>Proxy verification</span>
          {hasProxy && (
            <Button size="sm" variant="subtle" onClick={() => void c.verify(slotIndex)}>
              Re-test
            </Button>
          )}
        </div>
        <div className={cx(s.verifyBox, verifyState === 'ok' ? s.verifyOk : verifyState === 'bad' ? s.verifyBad : s.verifyPending)}>
          <div>
            <div className={s.verifyTitle} style={{ color: verifyState === 'ok' ? 'var(--status-live)' : verifyState === 'bad' ? 'var(--status-dead)' : 'var(--dim)' }}>
              {!hasProxy ? 'NO PROXY' : isDead ? 'DOWN' : verified ? 'WORKING' : 'VERIFYING…'}
            </div>
            {pv && !isDead && <div className={s.verifyMeta}>{[pv.ip, pv.geo].filter(Boolean).join(' · ')}</div>}
          </div>
        </div>
        {verified && (
          <>
            <div className={s.kv}>
              <span className={s.kvKey}>Exit IP</span>
              <button className={cx(s.kvVal, s.copyBtn)} title="Copy" onClick={() => copy(pv?.ip)}>
                {pv?.ip || '—'}
              </button>
            </div>
            <div className={s.kv}>
              <span className={s.kvKey}>Geo</span>
              <span className={s.kvVal}>{pv?.geo || '—'}</span>
            </div>
          </>
        )}
        <div style={{ marginTop: 6 }}>
          {checks.map((ch) => (
            <div key={ch.label} className={s.check}>
              <span className={ch.ok ? s.checkOk : s.checkOff}>{ch.ok ? <Check size={14} /> : <X size={13} />}</span>
              {ch.label}
            </div>
          ))}
        </div>
      </div>

      {/* Proxy config */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <span className={s.sectionLabel}>Proxy</span>
          {hasProxy && (
            <Button size="sm" variant="subtle" onClick={() => setEditProxyOpen(true)}>
              Edit
            </Button>
          )}
        </div>
        {hasProxy && proxy ? (
          <>
            <div className={s.proxyLine}>
              <Pill variant="soft">{(proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className={s.proxyHost}>
                {proxy.host}
                {proxy.port ? `:${proxy.port}` : ''}
              </span>
            </div>
            <div className={s.kv}>
              <span className={s.kvKey}>Username</span>
              <span className={s.kvVal}>{proxy.username || '(none)'}</span>
            </div>
            {proxy.label && (
              <div className={s.kv}>
                <span className={s.kvKey}>Label</span>
                <span className={s.kvVal}>{proxy.label}</span>
              </div>
            )}
          </>
        ) : (
          <div className={s.empty} style={{ padding: '4px 0', justifyContent: 'flex-start' }}>
            No proxy on this cell.
          </div>
        )}
      </div>

      {/* Identity & emulation */}
      <div className={s.section}>
        <div className={s.sectionHead}>
          <span className={s.sectionLabel}>Identity &amp; emulation</span>
        </div>
        <div className={s.kv}>
          <span className={s.kvKey}>Device</span>
          <span className={s.kvVal}>{emulationMode === 'mobile' ? 'Mobile' : 'Desktop'}</span>
        </div>
        <div className={s.kv}>
          <span className={s.kvKey}>Viewport</span>
          <span className={s.kvVal}>{viewportWidth > 0 ? `${viewportWidth}px` : 'Auto'}</span>
        </div>
        <div className={s.kv}>
          <span className={s.kvKey}>Location</span>
          <span className={s.kvVal}>{locationLabel || 'Real'}</span>
        </div>
      </div>

      <ProxyEditDialog
        open={editProxyOpen}
        slotIndex={slotIndex}
        currentProxy={proxy?.raw ?? ''}
        onApply={(p) => void c.launch(slotIndex, p, navState?.url ?? 'about:blank', false)}
        onClose={() => setEditProxyOpen(false)}
      />
    </div>
  )
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname || url
  } catch {
    return url
  }
}
