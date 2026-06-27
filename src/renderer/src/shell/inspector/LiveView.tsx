import { useState } from 'react'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  InfoIcon,
  MirrorLeaderIcon,
  MuteIcon,
  OverrideMarkIcon,
  ParkIcon,
  ReloadIcon,
  SoloIcon,
  UnmuteIcon,
  UnsoloIcon,
} from '../../ui/icons'
import {
  Button,
  IconButton,
  Pill,
  ProgressMeter,
  KeyValueRow,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  cx,
} from '../../ui'
import { ProxyEditDialog } from '../../surfaces/ProxyEditDialog'
import { cellName } from '../../lib/cellName'
import { VIEWPORT_PRESETS } from '../../../../shared/emulation'
import type { EmulationMode, ReloadMode } from '../../../../shared/types'
import { InspectorFrame, Section, LivePage } from './InspectorParts'
import { copy, safeHost, RAM_METER_REF_MB, ZOOM_PRESETS, STATUS_LABEL } from './inspectorHelpers'
import type { InspectorCell, InspectorProps } from './Inspector.types'
import './inspector.css'

/** The live-cell inspector: identity + nav actions, then the Live page, Proxy
 *  verification, Proxy, Identity & emulation, and Session & resources sections. */
export function LiveView({ cell, ...props }: InspectorProps & { cell: InspectorCell }): JSX.Element {
  const {
    mirroring,
    disableWebRtc,
    emulationMode,
    viewportWidth,
    locationLabel,
    stats,
    onCollapse,
    newCellLabelMode,
    activeCellNameMode,
  } = props
  const [editProxyOpen, setEditProxyOpen] = useState(false)
  const c = window.panoptly.cell

  const { slotIndex, status, navState, proxyVerified: pv, proxy, hasProxy, muted, soloed, isLeader, persistent } = cell
  const st = STATUS_LABEL[status === 'dead' ? 'error' : status ?? 'idle'] ?? STATUS_LABEL.idle
  const isDead = pv?.dead === true
  const verified = !!pv && !isDead
  // A verified-but-direct result means the real IP is exposed (no proxy, or a
  // configured proxy that fell back to direct) — a caution, not a clean pass.
  const direct = verified && pv?.direct === true
  const reload = (mode: ReloadMode): void => void c.reload(slotIndex, mode)
  const relaunch = (reuse: boolean): void => void c.launch(slotIndex, proxy?.raw ?? '', navState?.url ?? 'about:blank', reuse)

  // Per-cell emulation override. A dropdown is a DOM overlay over the grid, so
  // hide native cells while it's open (same as the reload menu above).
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

  const checks: Array<{ label: string; ok: boolean }> = hasProxy
    ? [
        { label: 'Traffic proxied', ok: hasProxy && verified },
        { label: 'WebRTC no leak', ok: disableWebRtc },
        { label: 'Geo matches proxy', ok: verified && !!pv?.geo },
        { label: 'Real IP hidden', ok: hasProxy && verified && !pv?.direct },
      ]
    : [
        { label: 'Exit IP detected', ok: verified && !!pv?.ip },
        { label: 'WebRTC no leak', ok: disableWebRtc },
      ]

  // ok (green) = genuinely proxied; warn (amber) = real IP exposed (direct);
  // bad (red) = proxy down; pending (dim) = verification in flight.
  const verifyState = isDead ? 'bad' : verified ? (direct ? 'warn' : 'ok') : 'pending'
  // Plain-language explanation of the current state (shown via the ⓘ tooltip).
  // "Direct" is purely a config check: the cell has no proxy line, so the echo
  // fetch went out on the machine's own network and the IP shown is the real one.
  const verifyHelp =
    verifyState === 'warn'
      ? 'No proxy on this cell, so it connects through your real network. The address below is your actual public IP, visible to every site you open in this cell. Add a proxy to mask it.'
      : verifyState === 'ok'
        ? "Traffic exits through the proxy. The address below is the proxy's IP, so your real IP stays hidden."
        : verifyState === 'bad'
          ? 'The proxy is not responding, so this cell has no verified exit. Check the proxy details below.'
          : "Checking this cell's exit IP."

  return (
    <InspectorFrame onCollapse={onCollapse}>
      {/* Identity + nav */}
      <div className="inspector__section">
        <div className="inspector__section-head">
          <span className="inspector__slot">#{cell.pos ?? slotIndex + 1}</span>
          <Pill variant="solid" color={st.color}>
            {st.label}
          </Pill>
          {mirroring && (
            <Pill variant={isLeader ? 'solid' : 'outline'} color="var(--accent)">
              {isLeader ? 'LEADER' : 'SYNC'}
            </Pill>
          )}
        </div>
        <div className="inspector__name">{cell.url
          ? (activeCellNameMode === 'title' && cell.navState?.pageTitle ? cell.navState.pageTitle : safeHost(cell.url))
          : cellName(slotIndex, cell.label, newCellLabelMode, cell.defaultName)
        }</div>
        {/* Nav + cell actions — icon-only with tooltips. Order: ← → ↻▾ | solo mute park close */}
        <div className="inspector__nav-row">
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
          <div className="inspector__reload-group">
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
          <div className="inspector__nav-sep" />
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
            className="inspector__action--full"
            onClick={() => {
              void window.panoptly.mirror.setMode(true)
              void window.panoptly.mirror.setLeader(slotIndex)
            }}
          >
            Start mirror from this cell
          </Button>
        ) : isLeader ? (
          <div className="inspector__mirror-strip">
            <span className="inspector__mirror-strip-label">
              <MirrorLeaderIcon size={12} /> Leading — live cells follow this one
            </span>
            <button className="inspector__mirror-strip-stop" onClick={() => void window.panoptly.mirror.setMode(false)}>
              Stop
            </button>
          </div>
        ) : (
          <Button size="sm" variant="primary" iconLeft={<MirrorLeaderIcon size={14} />} className="inspector__action--full" onClick={() => void window.panoptly.mirror.setLeader(slotIndex)}>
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
        action={{ label: 'Re-test', onClick: () => void c.verify(slotIndex) }}
      >
        <div className={cx('inspector__verify-box', verifyState === 'ok' ? 'inspector__verify--ok' : verifyState === 'bad' ? 'inspector__verify--bad' : verifyState === 'warn' ? 'inspector__verify--warn' : 'inspector__verify--pending')}>
          <div>
            <div className="inspector__verify-title" style={{ color: verifyState === 'ok' ? 'var(--status-live)' : verifyState === 'bad' ? 'var(--status-dead)' : verifyState === 'warn' ? 'var(--status-loading)' : 'var(--dim)' }}>
              {isDead ? 'DOWN' : verified ? (direct ? 'DIRECT' : 'WORKING') : 'VERIFYING…'}
              <Tooltip content={verifyHelp}>
                <button type="button" className="inspector__verify-info" aria-label={`What does ${verifyState === 'warn' ? 'DIRECT' : verifyState === 'ok' ? 'WORKING' : verifyState === 'bad' ? 'DOWN' : 'VERIFYING'} mean?`}>
                  <InfoIcon size={12} />
                </button>
              </Tooltip>
            </div>
            {pv && !isDead && <div className="inspector__verify-meta">{[pv.ip, pv.geo].filter(Boolean).join(' · ')}</div>}
          </div>
        </div>
        {/* Exit IP is always listed (it's the headline result, proxied or direct);
            shows the address once verified, else a pending / dash placeholder. */}
        <KeyValueRow label="Exit IP">
          <button className="inspector__copy-btn" title="Copy" onClick={() => copy(pv?.ip)} disabled={!pv?.ip}>
            {pv?.ip || (isDead ? '—' : 'Verifying…')}
          </button>
        </KeyValueRow>
        {/* Location always lists (like Exit IP) — resolved geo once it lands, else a
            pending/dash placeholder — for proxied AND direct/no-proxy cells. */}
        <KeyValueRow label="Geo" value={pv?.geo || (isDead ? '—' : 'Verifying…')} />
        {verified && pv?.latencyMs != null && <KeyValueRow label="Latency" value={`${pv.latencyMs} ms`} />}
        <div className="inspector__spacer-sm">
          {checks.map((ch) => (
            <div key={ch.label} className="inspector__check">
              <span className={ch.ok ? 'inspector__check--ok' : 'inspector__check--off'}>{ch.ok ? <CheckIcon size={14} /> : <CloseIcon size={13} />}</span>
              {ch.label}
            </div>
          ))}
        </div>
      </Section>

      {/* PROXY */}
      <Section label="Proxy" action={hasProxy ? { label: 'Edit', onClick: () => setEditProxyOpen(true) } : undefined}>
        {hasProxy && proxy ? (
          <>
            <div className="inspector__proxy-line">
              <Pill variant="soft">{(proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className="inspector__proxy-host">
                {proxy.host}
                {proxy.port ? `:${proxy.port}` : ''}
              </span>
            </div>
            <KeyValueRow label="Username" value={proxy.username || '(none)'} />
            {proxy.label && <KeyValueRow label="Label" value={proxy.label} />}
          </>
        ) : (
          <div className={cx('inspector__empty', 'inspector__empty--inline')}>
            No proxy on this cell.
          </div>
        )}
      </Section>

      {/* IDENTITY & EMULATION */}
      <Section label="Identity & emulation">
        <KeyValueRow
          label={<>Device{deviceOverridden && <span className="inspector__override-mark" title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className="inspector__key-value-menu-btn" aria-label="Set this cell's device class">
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
          label={<>Viewport{vpOverridden && <span className="inspector__override-mark" title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className="inspector__key-value-menu-btn" aria-label="Set this cell's viewport">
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
          label={<>Zoom{zoomOverridden && <span className="inspector__override-mark" title="Overrides the global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className="inspector__key-value-menu-btn" aria-label="Set this cell's zoom">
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
        <div className="inspector__identity">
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
    </InspectorFrame>
  )
}
