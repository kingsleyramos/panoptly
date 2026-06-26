import { useState, useEffect, type ReactNode } from 'react'
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, ChevronDownIcon, ChevronRightIcon, CloseIcon, EnterIcon, MirrorLeaderIcon, MuteIcon, OverrideMarkIcon, ParkIcon, ReloadIcon, SoloIcon, UnmuteIcon, UnsoloIcon } from '../ui/icons'
import {
  Button,
  IconButton,
  Pill,
  ProgressMeter,
  SectionLabel,
  KeyValueRow,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  cx,
} from '../ui'
import { ProxyEditDialog } from '../surfaces/ProxyEditDialog'
import { normalizeUrl } from '../lib/launchPlan'
import { cellName } from '../lib/cellName'
import { PARK_REASON_TEXT } from '../lib/parked'
import { CHROME_HEIGHT } from '../../../shared/constants'
import { VIEWPORT_PRESETS } from '../../../shared/emulation'
import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  CellStatus,
  EmulationMode,
  ParkReason,
  ProxyConfig,
  ReloadMode,
} from '../../../shared/types'
import s from './inspector.module.css'

export interface InspectorCell {
  slotIndex: number
  isLive: boolean
  /** Configured-but-not-launched placeholder (no browser yet). */
  isPlaceholder?: boolean
  /** Parked (suspended) cell holding its slot. */
  isParked?: boolean
  /** Why the cell was parked (the parked view's "why" line). */
  parkReason?: ParkReason
  /** The specific governor condition behind an auto-park (cap / breached threshold). */
  parkDetail?: string
  /** Parked cell's session partition (Activate/Delete target). */
  partition?: string
  /** Label / persona (used for the placeholder header). */
  label?: string
  status?: CellStatus
  url?: string
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  proxy?: ProxyConfig
  hasProxy: boolean
  muted: boolean
  soloed: boolean
  isLeader: boolean
  /** Session mode — true = Persistent (cookies survive), false = Fresh. */
  persistent?: boolean
  /** Active per-cell emulation override (viewport / zoom / device), if any. */
  override?: { viewportWidth?: number; zoomFactor?: number; device?: EmulationMode }
}

export interface InspectorProps {
  cell: InspectorCell | null
  mirroring: boolean
  disableWebRtc: boolean
  emulationMode: EmulationMode
  viewportWidth: number
  locationLabel?: string
  /** Per-cell CPU/RAM for the SESSION & RESOURCES section (live; data-novisual). */
  stats?: { cpuPercent: number; ramMb: number }
  onCollapse: () => void
  /** Controls the fallback name for cells with no user-set label. */
  newCellLabelMode?: 'number' | 'dash'
  /** Controls the live-cell header name: domain or page title. */
  activeCellNameMode?: 'hostname' | 'title'
  /** Activate (remount) the inspected parked cell into its slot. */
  onActivateParked?: (slotIndex: number, partition?: string) => void
  /** Delete the inspected parked cell's saved session (with an Undo window). */
  onDeleteParked?: (partition?: string) => void
}

/** Soft reference for the RAM meter fill (the exact MB value is authoritative). */
const RAM_METER_REF_MB = 1024

/** Page-zoom steps offered in the inspector's per-cell zoom menu (1 = reset). */
const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5] as const

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  live: { label: 'LIVE', color: 'var(--status-live)' },
  loading: { label: 'LOADING', color: 'var(--status-loading)' },
  idle: { label: 'IDLE', color: 'var(--status-idle)' },
  dead: { label: 'DEAD', color: 'var(--status-dead)' },
  error: { label: 'ERROR', color: 'var(--status-dead)' },
  crashed: { label: 'CRASHED', color: 'var(--status-crashed)' },
}

export function InspectorReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  // Collapsed inspector = a 26px strip carrying the expand chevron.
  return (
    <div className={s['inspector__collapsed-strip']}>
      <button className={s['inspector__collapsed-expand']} onClick={onClick} aria-label="Open inspector">
        <ChevronRightIcon size={16} className={s['inspector__flip-icon']} />
      </button>
    </div>
  )
}

function copy(text?: string): void {
  if (text) void navigator.clipboard.writeText(text).catch(() => {})
}

/**
 * LIVE PAGE — the cell's current URL as an editable field (Enter, or the ↵
 * button, loads it into the live cell) with the page title beneath it. The
 * draft re-syncs whenever the cell navigates or the selected cell changes.
 */
function LivePage({ slotIndex, url, title, placeholderMode }: { slotIndex: number; url: string; title?: string; placeholderMode?: boolean }): JSX.Element {
  const [draft, setDraft] = useState(url)
  useEffect(() => setDraft(url), [url])
  const next = draft.trim()
  const dirty = next !== '' && next !== url
  const submit = (): void => {
    if (!dirty) return
    // Prepend https:// to a schemeless host (else main's http(s)-only sanitizer
    // drops it and nothing loads). A placeholder has no browser: setting its URL
    // launches it; a live cell just navigates.
    const target = normalizeUrl(next)
    if (!target) return
    if (placeholderMode) void window.panoptly.cell.setPlaceholder({ slotIndex, url: target })
    else void window.panoptly.cell.loadUrl(slotIndex, target)
  }
  return (
    <>
      <div className={s['inspector__live-page-row']}>
        <input
          className={s['inspector__live-page-url']}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            } else if (e.key === 'Escape') {
              setDraft(url)
              ;(e.target as HTMLInputElement).blur()
            }
          }}
          spellCheck={false}
          placeholder={placeholderMode ? 'No URL — click to set one' : 'Enter a URL…'}
          aria-label="Live page URL (press Enter to load)"
        />
        <Tooltip content="Load URL (Enter)">
          <button
            type="button"
            className={cx(s['inspector__live-page-go'], dirty && s['inspector__live-page-go--active'])}
            aria-label="Load URL"
            disabled={!dirty}
            onClick={submit}
          >
            <EnterIcon size={13} />
          </button>
        </Tooltip>
      </div>
      {title && title !== url && <div className={s['inspector__live-page-title']}>{title}</div>}
    </>
  )
}

/** A collapsible inspector accordion section: a SectionLabel header with a
 *  rotating chevron and an optional accent action button. */
function Section({
  label,
  action,
  defaultOpen = true,
  children,
}: {
  label: string
  action?: { label: string; onClick: () => void }
  defaultOpen?: boolean
  children: ReactNode
}): JSX.Element {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={s['inspector__accordion']}>
      <div className={s['inspector__accordion-head']}>
        <button type="button" className={s['inspector__accordion-toggle']} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ChevronDownIcon size={12} className={cx(s['inspector__chevron'], !open && s['inspector__chevron--closed'])} />
          <SectionLabel>{label}</SectionLabel>
        </button>
        {action && (
          <button type="button" className={s['inspector__accordion-action']} onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      {open && <div className={s['inspector__accordion-body']}>{children}</div>}
    </div>
  )
}

/** Inline-editable cell name for a no-URL placeholder. Press Enter or blur to commit. */
function EditableName({ slotIndex, label, mode }: { slotIndex: number; label?: string; mode?: 'number' | 'dash' }): JSX.Element {
  const display = cellName(slotIndex, label, mode)
  const [draft, setDraft] = useState(label ?? '')
  useEffect(() => setDraft(label ?? ''), [label])
  const commit = (): void => {
    const v = draft.trim()
    if (v !== (label ?? '')) void window.panoptly.cell.setLabel(slotIndex, v)
  }
  return (
    <input
      className={s['inspector__name-input']}
      value={draft}
      placeholder={display}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); (e.target as HTMLInputElement).blur() }
        else if (e.key === 'Escape') { setDraft(label ?? ''); (e.target as HTMLInputElement).blur() }
      }}
      aria-label="Cell name (press Enter to rename)"
      spellCheck={false}
    />
  )
}

export function Inspector({
  cell,
  mirroring,
  disableWebRtc,
  emulationMode,
  viewportWidth,
  locationLabel,
  stats,
  onCollapse,
  newCellLabelMode,
  activeCellNameMode,
  onActivateParked,
  onDeleteParked,
}: InspectorProps): JSX.Element {
  const [editProxyOpen, setEditProxyOpen] = useState(false)
  const c = window.panoptly.cell

  const header = (
    <div className={s['inspector__header']}>
      <span className={s['inspector__header-title']}>Inspector</span>
      <IconButton size="sm" aria-label="Collapse inspector" onClick={onCollapse}>
        <ChevronRightIcon size={16} />
      </IconButton>
    </div>
  )

  // No-URL placeholder: a configured cell with no browser yet. Only the Live
  // Page (assign a URL → launches it) + the Proxy summary apply.
  if (cell && cell.isPlaceholder) {
    return (
      <div className={s['inspector']} data-testid="inspector">
        {header}
        <div className={s['inspector__section']}>
          <div className={s['inspector__section-head']}>
            <span className={s['inspector__slot']}>SLOT {String(cell.slotIndex + 1).padStart(2, '0')}</span>
            <Pill variant="soft" color="var(--status-idle)">NO URL</Pill>
          </div>
          <EditableName slotIndex={cell.slotIndex} label={cell.label} mode={newCellLabelMode} />
        </div>
        <Section label="Live page">
          <LivePage slotIndex={cell.slotIndex} url={cell.url ?? ''} title="New tab — no page loaded" placeholderMode />
        </Section>
        {cell.hasProxy && cell.proxy && (
          <Section label="Proxy">
            <div className={s['inspector__proxy-line']}>
              <Pill variant="soft">{(cell.proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className={s['inspector__proxy-host']}>
                {cell.proxy.host}
                {cell.proxy.port ? `:${cell.proxy.port}` : ''}
              </span>
            </div>
          </Section>
        )}
      </div>
    )
  }

  // Parked (suspended) cell: it holds its slot but has no browser. Show why it
  // was parked + Activate (remount) / Delete (drop the session).
  if (cell && cell.isParked) {
    return (
      <div className={s['inspector']} data-testid="inspector">
        {header}
        <div className={s['inspector__section']}>
          <div className={s['inspector__section-head']}>
            <span className={s['inspector__slot']}>SLOT {String(cell.slotIndex + 1).padStart(2, '0')}</span>
            <Pill variant="soft" color="var(--status-idle)">PARKED</Pill>
          </div>
          <EditableName slotIndex={cell.slotIndex} label={cell.label} mode={newCellLabelMode} />
          <div className={s['inspector__empty']}>
            <div className={s['inspector__park-why']}>
              <span>{cell.parkReason ? PARK_REASON_TEXT[cell.parkReason] : 'Parked'}</span>
              {cell.parkDetail && <span className={s['inspector__park-detail']}>{cell.parkDetail}</span>}
            </div>
          </div>
        </div>
        {cell.hasProxy && cell.proxy && (
          <Section label="Proxy">
            <div className={s['inspector__proxy-line']}>
              <Pill variant="soft">{(cell.proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className={s['inspector__proxy-host']}>
                {cell.proxy.host}
                {cell.proxy.port ? `:${cell.proxy.port}` : ''}
              </span>
            </div>
          </Section>
        )}
        <Section label="Parked cell">
          <div className={s['inspector__parked-actions']}>
            <Button variant="primary" size="sm" onClick={() => onActivateParked?.(cell.slotIndex, cell.partition)}>
              Activate
            </Button>
            <Button variant="subtle" size="sm" onClick={() => onDeleteParked?.(cell.partition)}>
              Delete
            </Button>
          </div>
        </Section>
      </div>
    )
  }

  if (!cell || !cell.isLive) {
    return (
      <div className={s['inspector']} data-testid="inspector">
        {header}
        <div className={s['inspector__empty']}>Click a live cell to inspect its page, proxy, and identity.</div>
      </div>
    )
  }

  const { slotIndex, status, navState, proxyVerified: pv, proxy, hasProxy, muted, soloed, isLeader, persistent } = cell
  const st = STATUS_LABEL[status === 'dead' ? 'error' : status ?? 'idle'] ?? STATUS_LABEL.idle
  const isDead = pv?.dead === true
  const verified = !!pv && !isDead
  const reload = (mode: ReloadMode): void => void c.reload(slotIndex, mode)
  const relaunch = (reuse: boolean): void => void c.launch(slotIndex, proxy?.raw ?? '', navState?.url ?? 'about:blank', reuse)

  // Per-cell emulation override. A dropdown is a DOM overlay over the grid,
  // so hide native cells while it's open (same as the reload menu above).
  const ov = cell.override
  const setOv = (patch: { viewportWidth?: number | null; zoomFactor?: number; device?: EmulationMode | null }): void =>
    void c.setOverride({ slotIndex, ...patch })
  const cellsOverlay = (o: boolean): void => void (o ? window.panoptly.hideCells() : window.panoptly.showCells())
  const vpOverridden = ov?.viewportWidth !== undefined
  const vpLabel = ov?.viewportWidth === undefined ? 'Inherit' : ov.viewportWidth === 0 ? 'Auto' : `${ov.viewportWidth}px`
  const globalVpLabel = viewportWidth > 0 ? `${viewportWidth}px` : 'Auto'
  const zoomOverridden = ov?.zoomFactor !== undefined
  const zoomLabel = `${Math.round((ov?.zoomFactor ?? 1) * 100)}%`
  const deviceOverridden = ov?.device !== undefined
  const deviceLabel = (ov?.device ?? emulationMode) === 'mobile' ? 'Mobile' : 'Desktop'
  const globalDeviceLabel = emulationMode === 'mobile' ? 'Mobile' : 'Desktop'

  const checks: Array<{ label: string; ok: boolean }> = [
    { label: 'Traffic proxied', ok: hasProxy && verified },
    { label: 'WebRTC no leak', ok: disableWebRtc },
    { label: 'Geo matches proxy', ok: verified && !!pv?.geo },
    { label: 'Real IP hidden', ok: hasProxy && verified && !pv?.direct },
  ]

  const verifyState = !hasProxy ? 'pending' : isDead ? 'bad' : verified ? 'ok' : 'pending'

  return (
    <div className={s['inspector']} data-testid="inspector">
      {header}

      {/* Identity + nav */}
      <div className={s['inspector__section']}>
        <div className={s['inspector__section-head']}>
          <span className={s['inspector__slot']}>SLOT {String(slotIndex + 1).padStart(2, '0')}</span>
          <Pill variant="solid" color={st.color}>
            {st.label}
          </Pill>
          {mirroring && (
            <Pill variant={isLeader ? 'solid' : 'outline'} color="var(--accent)">
              {isLeader ? 'LEADER' : 'SYNC'}
            </Pill>
          )}
        </div>
        <div className={s['inspector__name']}>{cell.url
          ? (activeCellNameMode === 'title' && cell.navState?.pageTitle ? cell.navState.pageTitle : safeHost(cell.url))
          : cellName(slotIndex, cell.label, newCellLabelMode)
        }</div>
        {/* Nav + cell actions — icon-only with tooltips. Order: ← → ↻▾ | solo mute park close */}
        <div className={s['inspector__nav-row']}>
          <Tooltip content="Go back">
            <IconButton size="sm" aria-label="Go back" disabled={!navState?.canGoBack} onClick={() => void c.navigateBack(slotIndex)} variant="bordered">
              <ArrowLeftIcon size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="Go forward">
            <IconButton size="sm" aria-label="Go forward" disabled={!navState?.canGoForward} onClick={() => void c.navigateForward(slotIndex)} variant="bordered">
              <ArrowRightIcon size={14} />
            </IconButton>
          </Tooltip>
          <div className={s['inspector__reload-group']}>
            <Tooltip content="Reload">
              <IconButton size="sm" aria-label="Reload" onClick={() => reload('normal')} variant="bordered">
                <ReloadIcon size={14} />
              </IconButton>
            </Tooltip>
            <Menu onOpenChange={(o) => void (o ? window.panoptly.hideCells() : window.panoptly.showCells())}>
              <MenuTrigger asChild>
                <IconButton size="sm" aria-label="Reload options" variant="bordered">
                  <ChevronDownIcon size={13} />
                </IconButton>
              </MenuTrigger>
              <MenuContent align="end">
                <MenuItem onSelect={() => reload('hard')}>Hard reload (ignore cache)</MenuItem>
                <MenuItem onSelect={() => reload('hard-clear-cookies')}>Reload + clear cookies</MenuItem>
                <MenuItem onSelect={() => reload('clear-all')}>Reload + clear all storage</MenuItem>
                <MenuSeparator />
                <MenuItem onSelect={() => relaunch(false)}>Relaunch (ephemeral session)</MenuItem>
                <MenuItem onSelect={() => relaunch(true)}>Relaunch (reuse session)</MenuItem>
              </MenuContent>
            </Menu>
          </div>
          <div className={s['inspector__nav-sep']} />
          <Tooltip content={soloed ? 'Exit solo' : 'Solo'}>
            <IconButton size="sm" aria-label={soloed ? 'Exit solo' : 'Solo'} active={soloed} onClick={() => void c.solo(soloed ? null : slotIndex)} variant="bordered">
              {soloed ? <UnsoloIcon size={14} /> : <SoloIcon size={14} />}
            </IconButton>
          </Tooltip>
          <Tooltip content={muted ? 'Unmute' : 'Mute'}>
            <IconButton size="sm" aria-label={muted ? 'Unmute' : 'Mute'} active={muted} onClick={() => void c.setMuted(slotIndex, !muted)} variant="bordered">
              {muted ? <MuteIcon size={14} /> : <UnmuteIcon size={14} />}
            </IconButton>
          </Tooltip>
          <Tooltip content="Park">
            <IconButton size="sm" aria-label="Park" onClick={() => void c.park(slotIndex)} variant="bordered">
              <ParkIcon size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip content="Close cell">
            <IconButton size="sm" aria-label="Close cell" onClick={() => void c.close(slotIndex)} variant="bordered" danger>
              <CloseIcon size={14} />
            </IconButton>
          </Tooltip>
        </div>
        {!mirroring ? (
          <Button
            size="sm"
            variant="primary"
            iconLeft={<MirrorLeaderIcon size={14} />}
            className={s['inspector__action--full']}
            onClick={() => {
              void window.panoptly.mirror.setMode(true)
              void window.panoptly.mirror.setLeader(slotIndex)
            }}
          >
            Start mirror from this cell
          </Button>
        ) : isLeader ? (
          <div className={s['inspector__mirror-strip']}>
            <span className={s['inspector__mirror-strip-label']}>
              <MirrorLeaderIcon size={12} /> Leading — live cells follow this one
            </span>
            <button className={s['inspector__mirror-strip-stop']} onClick={() => void window.panoptly.mirror.setMode(false)}>
              Stop
            </button>
          </div>
        ) : (
          <Button size="sm" variant="primary" iconLeft={<MirrorLeaderIcon size={14} />} className={s['inspector__action--full']} onClick={() => void window.panoptly.mirror.setLeader(slotIndex)}>
            Promote to leader
          </Button>
        )}
      </div>

      {/* LIVE PAGE */}
      <Section label="Live page">
        <LivePage slotIndex={slotIndex} url={cell.url ?? ''} title={navState?.pageTitle} />
      </Section>

      {/* PROXY VERIFICATION */}
      <Section
        label="Proxy verification"
        action={hasProxy ? { label: 'Re-test', onClick: () => void c.verify(slotIndex) } : undefined}
      >
        <div className={cx(s['inspector__verify-box'], verifyState === 'ok' ? s['inspector__verify--ok'] : verifyState === 'bad' ? s['inspector__verify--bad'] : s['inspector__verify--pending'])}>
          <div>
            <div className={s['inspector__verify-title']} style={{ color: verifyState === 'ok' ? 'var(--status-live)' : verifyState === 'bad' ? 'var(--status-dead)' : 'var(--dim)' }}>
              {!hasProxy ? 'NO PROXY' : isDead ? 'DOWN' : verified ? 'WORKING' : 'VERIFYING…'}
            </div>
            {pv && !isDead && <div className={s['inspector__verify-meta']}>{[pv.ip, pv.geo].filter(Boolean).join(' · ')}</div>}
          </div>
        </div>
        {/* Exit IP is always listed (it's the headline result, proxied or direct);
            shows the address once verified, else a pending / dash placeholder. */}
        <KeyValueRow label="Exit IP">
          <button className={s['inspector__copy-btn']} title="Copy" onClick={() => copy(pv?.ip)} disabled={!pv?.ip}>
            {pv?.ip || (isDead ? '—' : 'Verifying…')}
          </button>
        </KeyValueRow>
        {pv?.geo && <KeyValueRow label="Geo" value={pv.geo} />}
        {verified && pv?.latencyMs != null && <KeyValueRow label="Latency" value={`${pv.latencyMs} ms`} />}
        <div className={s['inspector__spacer-sm']}>
          {checks.map((ch) => (
            <div key={ch.label} className={s['inspector__check']}>
              <span className={ch.ok ? s['inspector__check--ok'] : s['inspector__check--off']}>{ch.ok ? <CheckIcon size={14} /> : <CloseIcon size={13} />}</span>
              {ch.label}
            </div>
          ))}
        </div>
      </Section>

      {/* PROXY */}
      <Section label="Proxy" action={hasProxy ? { label: 'Edit', onClick: () => setEditProxyOpen(true) } : undefined}>
        {hasProxy && proxy ? (
          <>
            <div className={s['inspector__proxy-line']}>
              <Pill variant="soft">{(proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className={s['inspector__proxy-host']}>
                {proxy.host}
                {proxy.port ? `:${proxy.port}` : ''}
              </span>
            </div>
            <KeyValueRow label="Username" value={proxy.username || '(none)'} />
            {proxy.label && <KeyValueRow label="Label" value={proxy.label} />}
          </>
        ) : (
          <div className={cx(s['inspector__empty'], s['inspector__empty--inline'])}>
            No proxy on this cell.
          </div>
        )}
      </Section>

      {/* IDENTITY & EMULATION */}
      <Section label="Identity & emulation">
        <KeyValueRow
          label={<>Device{deviceOverridden && <span className={s['inspector__override-mark']} title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className={s['inspector__key-value-menu-btn']} aria-label="Set this cell's device class">
                {deviceLabel}
                <ChevronDownIcon size={12} />
              </button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onSelect={() => setOv({ device: null })}>Inherit (global {globalDeviceLabel})</MenuItem>
              <MenuSeparator />
              <MenuItem onSelect={() => setOv({ device: 'desktop' })}>Desktop</MenuItem>
              <MenuItem onSelect={() => setOv({ device: 'mobile' })}>Mobile</MenuItem>
            </MenuContent>
          </Menu>
        </KeyValueRow>
        <KeyValueRow
          label={<>Viewport{vpOverridden && <span className={s['inspector__override-mark']} title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className={s['inspector__key-value-menu-btn']} aria-label="Set this cell's viewport">
                {vpLabel}
                <ChevronDownIcon size={12} />
              </button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onSelect={() => setOv({ viewportWidth: null })}>Inherit (global {globalVpLabel})</MenuItem>
              <MenuItem onSelect={() => setOv({ viewportWidth: 0 })}>Auto (fit cell)</MenuItem>
              <MenuSeparator />
              {VIEWPORT_PRESETS.map((wPx) => (
                <MenuItem key={wPx} onSelect={() => setOv({ viewportWidth: wPx })}>
                  {wPx}px
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </KeyValueRow>
        <KeyValueRow
          label={<>Zoom{zoomOverridden && <span className={s['inspector__override-mark']} title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className={s['inspector__key-value-menu-btn']} aria-label="Set this cell's zoom">
                {zoomLabel}
                <ChevronDownIcon size={12} />
              </button>
            </MenuTrigger>
            <MenuContent align="end">
              {ZOOM_PRESETS.map((z) => (
                <MenuItem key={z} onSelect={() => setOv({ zoomFactor: z })}>
                  {Math.round(z * 100)}%{z === 1 ? ' (reset)' : ''}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </KeyValueRow>
        <KeyValueRow label="Location" value={locationLabel || 'Real'} />
        <KeyValueRow label="WebRTC guard" value={disableWebRtc ? 'On' : 'Off'} />
      </Section>

      {/* SESSION & RESOURCES */}
      <Section label="Session & resources">
        <KeyValueRow label="Mode" value={persistent ? 'Persistent' : 'Ephemeral'} />
        <div className={s['inspector__identity']}>
          <ProgressMeter
            label="CPU"
            value={stats?.cpuPercent ?? 0}
            display={stats ? `${stats.cpuPercent.toFixed(0)}%` : '—'}
            novisual
          />
          <ProgressMeter
            label="RAM"
            value={stats ? (stats.ramMb / RAM_METER_REF_MB) * 100 : 0}
            display={stats ? `${stats.ramMb.toFixed(0)}MB` : '—'}
            novisual
          />
        </div>
      </Section>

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
