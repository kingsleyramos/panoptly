import { useState } from 'react'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  FieldsIcon,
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
  MenuCheckboxItem,
  MenuSeparator,
  cx,
} from '../../ui'
import { ProxyEditDialog } from '../../surfaces/ProxyEditDialog'
import { cellName } from '../../lib/cellName'
import { VIEWPORT_PRESETS } from '../../../../shared/emulation'
import { LOCATIONS } from '../../../../shared/locations'
import type { EmulationMode, ReloadMode, CellProxyVerifiedPayload } from '../../../../shared/types'
import { InspectorFrame, Section, LivePage } from './InspectorParts'
import { getInspectorProxyOpen, setInspectorProxyOpen, getExitIpFields, setExitIpFields } from '../../lib/uiState'
import { copy, safeHost, RAM_METER_REF_MB, ZOOM_PRESETS, STATUS_LABEL } from './inspectorHelpers'
import type { InspectorCell, InspectorProps } from './Inspector.types'
import './inspector.css'

/** The Exit IP section's selectable rows, in fixed display order. `address` is
 *  rendered specially (a copy button); the rest are label + value. Extend this
 *  list to expose more of the echo payload — the field selector picks it up. */
const EXIT_IP_FIELDS: { key: string; label: string; get: (pv: CellProxyVerifiedPayload) => string }[] = [
  { key: 'address', label: 'Address', get: (pv) => pv.ip },
  { key: 'version', label: 'IP version', get: (pv) => pv.ipVersion ?? '' },
  { key: 'geo', label: 'Geo', get: (pv) => pv.geo },
  { key: 'region', label: 'Region', get: (pv) => pv.region ?? '' },
  { key: 'postal', label: 'Postal', get: (pv) => pv.postal ?? '' },
  { key: 'coords', label: 'Coordinates', get: (pv) => (pv.latitude != null && pv.longitude != null ? `${pv.latitude}, ${pv.longitude}` : '') },
  { key: 'timezone', label: 'Timezone', get: (pv) => pv.timezone ?? '' },
  { key: 'org', label: 'ISP / Org', get: (pv) => pv.org ?? '' },
  { key: 'asn', label: 'ASN', get: (pv) => pv.asn ?? '' },
  { key: 'continent', label: 'Continent', get: (pv) => pv.continentCode ?? '' },
  { key: 'inEu', label: 'In EU', get: (pv) => (pv.inEu == null ? '' : pv.inEu ? 'Yes' : 'No') },
  { key: 'latency', label: 'Latency', get: (pv) => (pv.latencyMs != null ? `${pv.latencyMs} ms` : '') },
]

/** The live-cell inspector: identity + nav actions, then the Live page, Proxy
 *  verification, Proxy, Identity & emulation, and Session & resources sections. */
export function LiveView({ cell, ...props }: InspectorProps & { cell: InspectorCell }): JSX.Element {
  const {
    mirroring,
    disableWebRtc,
    emulationMode,
    viewportWidth,
    locationLabel,
    locationCountry,
    stats,
    onCollapse,
    newCellLabelMode,
    activeCellNameMode,
  } = props
  const [editProxyOpen, setEditProxyOpen] = useState(false)
  // undefined = user hasn't chosen; the Proxy section then uses its per-cell default.
  const [proxyOpenPref, setProxyOpenPref] = useState<boolean | undefined>(getInspectorProxyOpen)
  // Which Exit IP rows to show (persisted). The section's field selector toggles these.
  const [exitFields, setExitFields] = useState<string[]>(getExitIpFields)
  const showField = (key: string): boolean => exitFields.includes(key)
  const toggleExitField = (key: string): void =>
    setExitFields((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      setExitIpFields(next)
      return next
    })
  const c = window.panoptly.cell

  const { slotIndex, status, navState, proxyVerified: pv, proxy, hasProxy, muted, soloed, isLeader, persistent } = cell
  const statusLabel = STATUS_LABEL[status === 'dead' ? 'error' : status ?? 'idle'] ?? STATUS_LABEL.idle
  const isDead = pv?.dead === true
  const verified = !!pv && !isDead
  // `direct` (from main) means the cell is egressing on the REAL IP — determined by
  // comparing the exit IP to the machine's real IP, not by config. Split it by intent:
  //   leaking = proxy configured BUT real IP exposed  → security failure (red)
  //   intentionalDirect = no proxy, real IP by choice → caution (amber)
  const direct = verified && pv?.direct === true
  const leaking = direct && hasProxy
  const intentionalDirect = direct && !hasProxy
  // A proxied cell we couldn't compare against the real IP (offline / echo down):
  // not provably leak-free, so don't claim a confident pass.
  const leakUnverified = verified && hasProxy && !direct && pv?.leakChecked === false
  // M-12: this exit IP was served from the last-known cache because a fresh fetch
  // failed — it may be out of date (e.g. the network changed), so flag it.
  const stale = verified && pv?.stale === true
  // M-1: the spoofed browser location must actually match the proxy's exit country —
  // else IP-geo (proxy) and browser-geo diverge, a guaranteed mismatch a detector
  // catches. Green only when a location is set AND its country equals the verified
  // proxy country (no location → the browser reports the real geo, which doesn't match
  // the proxy, so this is correctly NOT a pass — the old check was green for ANY geo).
  const geoMatchesProxy =
    verified &&
    !direct &&
    !!locationCountry &&
    !!pv?.countryCode &&
    locationCountry.toUpperCase() === pv.countryCode.toUpperCase()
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
  // M-13: per-cell location override. Default (no override) auto-matches the proxy
  // (or the global override); a per-cell choice forces a city — for locale testing.
  const locOverridden = !!cell.locationOverride
  const effLoc = cell.effectiveLocationLabel
  const locLabel = locOverridden ? (effLoc ?? 'Custom') : effLoc ? `Default · ${effLoc}` : 'Default · Real'
  const autoLocLabel = 'Default (auto-match proxy / global)'

  // H-3: the WebRTC check reflects a REAL in-cell ICE probe once it has run
  // (webrtcChecked) — green only when it surfaced no real IP — instead of being
  // green purely from the global setting. Before the probe runs (frame not yet
  // loaded) it falls back to the guard setting as an interim.
  const webrtcOk = pv?.webrtcChecked ? pv?.webrtcLeak !== true : disableWebRtc
  // The proxy-verification checks (INS-02: they live in the Proxy section now, so
  // a no-proxy cell is never shown any of them). 'na' = not-applicable neutral
  // dash, not a failure — used for "Geo matches proxy" when no Location override
  // is set (a default proxied cell was wrongly showing a red ✕ before).
  type CheckState = 'ok' | 'off' | 'na'
  const checks: Array<{ label: string; state: CheckState; hint?: string }> = hasProxy
    ? [
        // A leak (direct === true) fails the proxy checks even though the fetch
        // succeeded — the traffic isn't actually masked.
        { label: 'Traffic proxied', state: verified && !direct ? 'ok' : 'off' },
        { label: 'WebRTC no leak', state: webrtcOk ? 'ok' : 'off' },
        {
          label: 'Geo matches proxy',
          state: !locOverridden ? 'na' : geoMatchesProxy ? 'ok' : 'off',
          hint: !locOverridden ? 'Set a Location override to align the browser geo with the proxy exit country.' : undefined,
        },
        // Only a verified, real-IP-compared, non-leak result passes "Real IP hidden".
        { label: 'Real IP hidden', state: verified && !direct && pv?.leakChecked === true ? 'ok' : 'off' },
      ]
    : []

  // Verify-box state. Drives the box color, title, and ⓘ help. leak (red) is a
  // proxied-but-exposed security failure; warn (amber) is an intentional no-proxy
  // direct; ok (green) is a masked proxy; bad (red) is a down proxy.
  type VerifyState = 'ok' | 'warn' | 'leak' | 'bad' | 'pending'
  const verifyState: VerifyState =
    isDead ? 'bad' : leaking ? 'leak' : intentionalDirect ? 'warn' : verified ? 'ok' : 'pending'
  // VIS-04: the *-text token variants — this colors text, and the bare status
  // vars fail AA as text on light-theme surfaces.
  const VERIFY_UI: Record<VerifyState, { cls: string; color: string; title: string }> = {
    ok:      { cls: 'inspector__verify--ok',      color: 'var(--status-live-text)',    title: 'WORKING' },
    warn:    { cls: 'inspector__verify--warn',    color: 'var(--status-loading-text)', title: 'DIRECT' },
    leak:    { cls: 'inspector__verify--bad',     color: 'var(--status-dead-text)',    title: 'REAL IP EXPOSED' },
    bad:     { cls: 'inspector__verify--bad',     color: 'var(--status-dead-text)',    title: 'DOWN' },
    pending: { cls: 'inspector__verify--pending', color: 'var(--dim)',            title: 'VERIFYING…' },
  }
  const verifyUi = VERIFY_UI[verifyState]
  // Plain-language explanation, shown via the ⓘ tooltip. "Direct" is about actual
  // egress, not config: the exit IP equals the real IP, so traffic is unmasked.
  const verifyHelp =
    verifyState === 'leak'
      ? 'This cell has a proxy configured, but its exit IP equals your real public IP, so traffic is NOT being masked. Your real IP is exposed to every site opened here. The proxy is down, misconfigured, or not carrying traffic. Fix or remove the proxy.'
      : verifyState === 'warn'
        ? 'No proxy on this cell, so it connects through your real network. The address below is your actual public IP, visible to every site you open in this cell. Add a proxy to mask it.'
        : verifyState === 'ok'
          ? leakUnverified
            ? 'Traffic exits through the proxy, but your real IP could not be fetched just now, so a leak could not be ruled out. It will re-check automatically.'
            : "Traffic exits through the proxy and its exit IP differs from your real IP, so your real IP stays hidden."
          : verifyState === 'bad'
            ? 'The proxy is not responding, so this cell has no verified exit. Check the proxy details below.'
            : "Checking this cell's exit IP."
  const verifyHelpFull = stale
    ? `${verifyHelp} (Showing the last confirmed reading. It could not be refreshed just now, so it may be out of date.)`
    : verifyHelp

  // INS-02: the always-visible source pill on the Exit IP section. It carries the
  // leak signal too, so a leak reads even when the Proxy section is collapsed.
  const SOURCE_PILL: Record<VerifyState, { text: string; color: string } | null> = {
    ok: { text: 'VIA PROXY', color: 'var(--status-live-text)' },
    warn: { text: 'DIRECT · your real IP', color: 'var(--status-loading-text)' },
    leak: { text: 'REAL IP EXPOSED', color: 'var(--status-dead-text)' },
    bad: { text: 'PROXY DOWN', color: 'var(--status-dead-text)' },
    pending: null,
  }
  const sourcePill = SOURCE_PILL[verifyState]

  // Proxy section open state, persisted (INS-02). Default: open for a proxied
  // cell, collapsed for a no-proxy one (so no-proxy users aren't shown proxy
  // checks). A LEAK forces it open and blocks collapse — a real-IP exposure must
  // never be hideable.
  const proxyOpen = leaking || (proxyOpenPref ?? hasProxy)
  const toggleProxy = (): void => {
    if (leaking) return
    const next = !(proxyOpenPref ?? hasProxy)
    setProxyOpenPref(next)
    setInspectorProxyOpen(next)
  }

  return (
    <InspectorFrame onCollapse={onCollapse}>
      {/* Identity + nav */}
      <div className="inspector__section">
        <div className="inspector__section-head">
          <span className="inspector__slot">#{cell.pos ?? slotIndex + 1}</span>
          <Pill variant="solid" color={statusLabel.color}>
            {statusLabel.label}
          </Pill>
          {mirroring && (
            <Pill variant={isLeader ? 'solid' : 'outline'} color="var(--accent)">
              {isLeader ? 'LEADER' : 'FOLLOWER'}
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
          {/* INS-01: Mirror is a niche mode, so it's a peer icon here (not the old
              full-width primary that dominated the panel). Only shown when not already
              mirroring — the leader/promote strips below take over once it's on. */}
          {!mirroring && (
            <Tooltip content="Mirror from here">
              <IconButton
                size="sm"
                aria-label="Mirror from here"
                onClick={() => {
                  void window.panoptly.mirror.setMode(true)
                  void window.panoptly.mirror.setLeader(slotIndex)
                }}
                variant="bordered"
              >
                <MirrorLeaderIcon size={14} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip content={soloed ? 'Collapse' : 'Expand'}>
            <IconButton size="sm" aria-label={soloed ? 'Collapse' : 'Expand'} active={soloed} onClick={() => void c.solo(soloed ? null : slotIndex)} variant="bordered">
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
        {/* Mirror START is the nav-row icon above (INS-01). Once mirror is ON, this
            shows the leader status strip, or a promote action for a follower cell. */}
        {mirroring && (isLeader ? (
          <div className="inspector__mirror-strip">
            <span className="inspector__mirror-strip-label">
              <MirrorLeaderIcon size={12} /> Leading, live cells follow this one
            </span>
            <button className="inspector__mirror-strip-stop" onClick={() => void window.panoptly.mirror.setMode(false)}>
              Stop
            </button>
          </div>
        ) : (
          <Button size="sm" variant="primary" iconLeft={<MirrorLeaderIcon size={14} />} className="inspector__action--full" onClick={() => void window.panoptly.mirror.setLeader(slotIndex)}>
            Lead from this cell
          </Button>
        ))}
      </div>

      {/* LIVE PAGE */}
      <Section label="Live page">
        <LivePage slotIndex={slotIndex} url={cell.url ?? ''} title={navState?.pageTitle} />
      </Section>

      {/* EXIT IP — the headline result, always shown, proxy or not (INS-02/03).
          The source pill carries the leak signal, so it reads even if the Proxy
          section below is collapsed. This section never scolds a no-proxy user. */}
      <Section
        label="Exit IP"
        badge={
          <span className="inspector__exit-ip-head">
            {sourcePill && (
              <Pill variant="soft" color={sourcePill.color} className="inspector__source-pill">{sourcePill.text}</Pill>
            )}
            <Menu onOpenChange={cellsOverlay}>
              <MenuTrigger asChild>
                <IconButton size="sm" variant="bordered" aria-label="Choose which Exit IP fields to show">
                  <FieldsIcon size={13} />
                </IconButton>
              </MenuTrigger>
              <MenuContent align="end">
                {EXIT_IP_FIELDS.map((f) => (
                  <MenuCheckboxItem
                    key={f.key}
                    checked={showField(f.key)}
                    onCheckedChange={() => toggleExitField(f.key)}
                    onSelect={(e) => e.preventDefault()}
                  >
                    {f.label}
                  </MenuCheckboxItem>
                ))}
              </MenuContent>
            </Menu>
          </span>
        }
      >
        {EXIT_IP_FIELDS.filter((f) => showField(f.key)).map((f) => {
          if (f.key === 'address') {
            return (
              <KeyValueRow key="address" label="Address">
                <button className="inspector__copy-btn" title="Copy" onClick={() => copy(pv?.ip)} disabled={!pv?.ip}>
                  {pv?.ip || (isDead ? '—' : 'Verifying…')}
                </button>
              </KeyValueRow>
            )
          }
          const val = pv ? f.get(pv) : ''
          // Geo keeps the Verifying…/— affordance; the opt-in extras just show — when
          // the echo didn't provide them.
          const display = val || (f.key === 'geo' ? (isDead ? '—' : 'Verifying…') : '—')
          return <KeyValueRow key={f.key} label={f.label} value={display} />
        })}
        {stale && <div className="inspector__stale-note">Last known reading — could not refresh just now.</div>}
      </Section>

      {/* PROXY — endpoint + verification verdict + checks. Collapsible + persisted
          so no-proxy users can hide it for good; a leak forces it open. */}
      <Section
        label="Proxy"
        open={proxyOpen}
        onToggle={toggleProxy}
        action={hasProxy ? { label: 'Re-test', onClick: () => void c.verify(slotIndex) } : undefined}
      >
        {hasProxy && proxy ? (
          <>
            <div className="inspector__proxy-line">
              <Pill variant="soft">{(proxy.scheme || 'http').toUpperCase()}</Pill>
              <span className="inspector__proxy-host">
                {proxy.host}
                {proxy.port ? `:${proxy.port}` : ''}
              </span>
              <button type="button" className="inspector__proxy-edit" onClick={() => setEditProxyOpen(true)}>Edit</button>
            </div>
            {proxy.username && <KeyValueRow label="Username" value={proxy.username} />}
            {proxy.label && <KeyValueRow label="Label" value={proxy.label} />}
            {/* Verdict word + ⓘ only — the IP / geo are in Exit IP above (INS-03). */}
            <div className={cx('inspector__verify-box', verifyUi.cls)}>
              <div className="inspector__verify-title" style={{ color: verifyUi.color }}>
                {verifyUi.title}
                <Tooltip content={verifyHelpFull}>
                  <button type="button" className="inspector__verify-info" aria-label={`What does "${verifyUi.title}" mean?`}>
                    <InfoIcon size={12} />
                  </button>
                </Tooltip>
              </div>
            </div>
            <div className="inspector__spacer-sm">
              {checks.map((ch) => {
                const mark =
                  ch.state === 'ok' ? <CheckIcon size={14} /> : ch.state === 'na' ? <span aria-hidden>—</span> : <CloseIcon size={13} />
                const markCls =
                  ch.state === 'ok' ? 'inspector__check--ok' : ch.state === 'na' ? 'inspector__check--na' : 'inspector__check--off'
                return (
                  <div key={ch.label} className="inspector__check">
                    <span className={markCls}>{mark}</span>
                    {ch.hint ? (
                      <Tooltip content={ch.hint}>
                        <span className="inspector__check-label--hint" tabIndex={0}>{ch.label}</span>
                      </Tooltip>
                    ) : (
                      ch.label
                    )}
                  </div>
                )
              })}
            </div>
          </>
        ) : (
          <div className={cx('inspector__empty', 'inspector__empty--inline')}>
            No proxy on this cell — it exits on your real IP.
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
        <KeyValueRow
          label={<>Location{locOverridden && <span className="inspector__override-mark" title="Overrides the auto / global default"><OverrideMarkIcon size={8} fill="currentColor" aria-hidden /></span>}</>}
        >
          <Menu onOpenChange={cellsOverlay}>
            <MenuTrigger asChild>
              <button className="inspector__key-value-menu-btn" aria-label="Set this cell's spoofed location">
                {locLabel}
                <ChevronDownIcon size={12} />
              </button>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem onSelect={() => void c.setLocation(slotIndex, null)}>{autoLocLabel}</MenuItem>
              <MenuSeparator />
              {LOCATIONS.map((l) => (
                <MenuItem key={l.id} onSelect={() => void c.setLocation(slotIndex, l.id)}>
                  {l.label}
                </MenuItem>
              ))}
            </MenuContent>
          </Menu>
        </KeyValueRow>
        <KeyValueRow label="WebRTC guard (global)" value={disableWebRtc ? 'On' : 'Off'} />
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
