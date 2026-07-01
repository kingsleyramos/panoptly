import { useEffect, useRef, useState } from 'react'
import {
  KeyValueRow,
  SegmentedControl,
  Popover,
  Input,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuSeparator,
  cx,
} from '../../ui'
import {
  ChevronDownIcon,
  OverrideMarkIcon,
  LockIcon,
  UnlockIcon,
  WarningIcon,
} from '../../ui/icons'
import {
  LOCATIONS,
  applyPresetToIdentity,
  applyCityToIdentity,
  isIdentityEmpty,
} from '../../../../shared/locations'
import { localeForCountry } from '../../../../shared/countryLocale'
import type { IdentityConfig, GeoPosture, CityHit } from '../../../../shared/types'
import type { InspectorCell } from './Inspector.types'

// ── Static option lists ───────────────────────────────────────────────────────

const POSTURES: ReadonlyArray<{ value: GeoPosture; label: string; help: string }> = [
  { value: 'block', label: 'Block', help: 'Deny the geolocation permission — the site gets "permission denied".' },
  { value: 'spoof', label: 'Spoof', help: 'Report the chosen coordinates (the DevTools override). Real location is never read.' },
  { value: 'unavailable', label: 'Unavail.', help: 'Permission granted, but the API returns "position unavailable".' },
]

/** Locale presets drawn from the built-in cities (unique, sorted). */
const LOCALE_PRESETS = Array.from(new Set(LOCATIONS.map((l) => l.locale))).sort()

/** All IANA timezones for the advanced picker (empty if the runtime lacks the API). */
const TIMEZONES: string[] = (() => {
  try {
    const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
    return typeof sv === 'function' ? sv('timeZone') : []
  } catch {
    return []
  }
})()

// ── Small building blocks ─────────────────────────────────────────────────────

function LockToggle({ locked, onToggle, axis }: { locked: boolean; onToggle: () => void; axis: string }): JSX.Element {
  return (
    <button
      type="button"
      className={cx('identity__lock', locked && 'identity__lock--on')}
      title={locked ? `${axis} locked — kept when you pick a city` : `Lock ${axis} (keep it when switching cities)`}
      aria-pressed={locked}
      aria-label={`${locked ? 'Unlock' : 'Lock'} ${axis}`}
      onClick={onToggle}
    >
      {locked ? <LockIcon size={11} /> : <UnlockIcon size={11} />}
    </button>
  )
}

function OverrideMark(): JSX.Element {
  return (
    <span className="inspector__override-mark" title="Overrides the global / auto default">
      <OverrideMarkIcon size={8} fill="currentColor" aria-hidden />
    </span>
  )
}

/** A searchable dropdown of world cities (offline dataset + opt-in geocoder) with
 *  the 24 built-in presets pinned when the query is empty. */
function CityPicker({
  label,
  disabled,
  onPreset,
  onCity,
  onInherit,
  onCustom,
}: {
  label: string
  disabled: boolean
  onPreset: (id: string) => void
  onCity: (hit: CityHit) => void
  onInherit: () => void
  onCustom: () => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<CityHit[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const query = q.trim()
    if (query.length < 2) { setHits([]); return }
    let cancelled = false
    const t = setTimeout(() => {
      void window.panoptly.settings.searchCities(query, 25).then((r) => { if (!cancelled) setHits(r) })
    }, 180)
    return () => { cancelled = true; clearTimeout(t) }
  }, [q, open])

  const presets = q.trim()
    ? LOCATIONS.filter((l) => l.label.toLowerCase().includes(q.trim().toLowerCase()))
    : LOCATIONS
  const pick = (fn: () => void): void => { fn(); setOpen(false); setQ('') }

  return (
    <Popover
      open={open}
      onOpenChange={(o) => { setOpen(o); if (o) setTimeout(() => inputRef.current?.focus(), 0) }}
      align="end"
      className="identity__combo"
      trigger={
        <button
          className="inspector__key-value-menu-btn"
          aria-label="Set this cell's spoofed location"
          disabled={disabled}
        >
          {label}
          <ChevronDownIcon size={12} />
        </button>
      }
    >
      <Input
        ref={inputRef}
        className="identity__combo-input"
        placeholder="Search any city…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="identity__combo-list" role="listbox">
        <button className="identity__combo-item" onClick={() => pick(onInherit)}>Inherit / auto-match proxy</button>
        <button className="identity__combo-item" onClick={() => pick(onCustom)}>Custom latitude / longitude…</button>
        <div className="identity__combo-sep" />
        {presets.slice(0, 24).map((l) => (
          <button key={l.id} className="identity__combo-item" onClick={() => pick(() => onPreset(l.id))}>
            {l.label}
          </button>
        ))}
        {hits.map((h, i) => (
          <button
            key={`${h.name}-${h.country}-${i}`}
            className="identity__combo-item"
            onClick={() => pick(() => onCity(h))}
          >
            {h.name}
            <span className="identity__combo-sub">
              {[h.admin1, h.country].filter(Boolean).join(', ')}{h.online ? ' · web' : ''}
            </span>
          </button>
        ))}
        {q.trim().length >= 2 && hits.length === 0 && presets.length === 0 && (
          <div className="identity__combo-empty">No matches.</div>
        )}
      </div>
    </Popover>
  )
}

/** A searchable timezone dropdown (IANA zones). */
function TimezonePicker({
  label,
  onInherit,
  onPick,
}: {
  label: string
  onInherit: () => void
  onPick: (tz: string) => void
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const shown = (q.trim() ? TIMEZONES.filter((t) => t.toLowerCase().includes(q.trim().toLowerCase())) : TIMEZONES).slice(0, 60)
  const pick = (fn: () => void): void => { fn(); setOpen(false); setQ('') }
  return (
    <Popover
      open={open}
      onOpenChange={(o) => { setOpen(o); if (o) setTimeout(() => inputRef.current?.focus(), 0) }}
      align="end"
      className="identity__combo"
      trigger={
        <button className="inspector__key-value-menu-btn" aria-label="Set this cell's timezone">
          {label}
          <ChevronDownIcon size={12} />
        </button>
      }
    >
      <Input
        ref={inputRef}
        className="identity__combo-input"
        placeholder="Search timezone…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="identity__combo-list" role="listbox">
        <button className="identity__combo-item" onClick={() => pick(onInherit)}>Bundled with location</button>
        <div className="identity__combo-sep" />
        {shown.map((t) => (
          <button key={t} className="identity__combo-item" onClick={() => pick(() => onPick(t))}>{t}</button>
        ))}
      </div>
    </Popover>
  )
}

// ── The section ────────────────────────────────────────────────────────────────

/** DevTools-Sensors-style per-cell identity controls: geolocation posture +
 *  location (preset / any world city / custom), an independent language axis, and
 *  an advanced timezone override — each with a per-axis lock. */
export function IdentityControls({ cell, geoMatchesProxy }: { cell: InspectorCell; geoMatchesProxy: boolean }): JSX.Element {
  const slotIndex = cell.slotIndex
  const base = cell.identityOverride ?? {}
  const eff = cell.effectiveIdentity
  const locks = base.locks ?? {}
  const overridden = !!cell.identityOverride

  const apply = (next: IdentityConfig): void =>
    void window.panoptly.cell.setIdentity(slotIndex, isIdentityEmpty(next) ? null : next)
  const patch = (p: Partial<IdentityConfig>): void => apply({ ...base, ...p })
  const toggleLock = (axis: 'geo' | 'locale' | 'timezone'): void =>
    apply({ ...base, locks: { ...locks, [axis]: locks[axis] ? undefined : true } })

  const posture: GeoPosture = eff?.geoPosture ?? 'block'
  const geoLabel = cell.effectiveIdentityLabel?.split(' · ')[1] ?? (posture === 'block' ? '—' : 'Custom')
  const localeLabel = eff?.locale ?? 'Not set'
  const tzLabel = eff?.timezone ?? 'Not set'

  const onCustomLatLng = (): void => {
    const raw = window.prompt('Enter "latitude, longitude" (e.g. 35.68, 139.75):', '')
    if (!raw) return
    const [la, lo] = raw.split(',').map((s) => Number(s.trim()))
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return
    apply(applyCityToIdentity({ ...base, geoPosture: 'spoof' }, { lat: la, lng: lo, label: `${la.toFixed(2)}, ${lo.toFixed(2)}` }, null))
  }
  const onCustomLocale = (): void => {
    const raw = window.prompt('Enter a BCP-47 language tag (e.g. fr-FR):', eff?.locale ?? '')
    if (raw == null) return
    patch({ locale: raw.trim() || undefined })
  }

  return (
    <>
      <KeyValueRow label={<>Location{overridden && <OverrideMark />}</>}>
        <div className="identity__row">
          <SegmentedControl
            className="identity__posture"
            aria-label="Geolocation posture"
            value={posture}
            onValueChange={(p) => patch({ geoPosture: p })}
            options={POSTURES.map((p) => ({ value: p.value, label: p.label, 'aria-label': p.help }))}
          />
          <LockToggle locked={!!locks.geo} onToggle={() => toggleLock('geo')} axis="Location" />
        </div>
      </KeyValueRow>

      <KeyValueRow label="City">
        <CityPicker
          label={geoLabel}
          disabled={posture !== 'spoof'}
          onPreset={(id) => apply(applyPresetToIdentity(base, id))}
          onCity={(h) => apply(applyCityToIdentity(base, h, localeForCountry(h.country)))}
          onInherit={() => patch({ geoSource: undefined })}
          onCustom={onCustomLatLng}
        />
      </KeyValueRow>

      <KeyValueRow label={<>Language<LockToggle locked={!!locks.locale} onToggle={() => toggleLock('locale')} axis="Language" /></>}>
        <Menu onOpenChange={(o) => void (o ? window.panoptly.hideCells() : window.panoptly.showCells())}>
          <MenuTrigger asChild>
            <button className="inspector__key-value-menu-btn" aria-label="Set this cell's browser language">
              {localeLabel}
              <ChevronDownIcon size={12} />
            </button>
          </MenuTrigger>
          <MenuContent align="end">
            <MenuItem onSelect={() => patch({ locale: undefined })}>Inherit (bundled with city)</MenuItem>
            <MenuItem onSelect={() => patch({ locale: 'auto' })}>Auto (match location / proxy)</MenuItem>
            <MenuItem onSelect={onCustomLocale}>Custom locale…</MenuItem>
            <MenuSeparator />
            {LOCALE_PRESETS.map((loc) => (
              <MenuItem key={loc} onSelect={() => patch({ locale: loc })}>{loc}</MenuItem>
            ))}
          </MenuContent>
        </Menu>
      </KeyValueRow>

      <KeyValueRow label={<>Timezone<LockToggle locked={!!locks.timezone} onToggle={() => toggleLock('timezone')} axis="Timezone" /></>}>
        <TimezonePicker
          label={tzLabel}
          onInherit={() => patch({ timezone: undefined })}
          onPick={(tz) => patch({ timezone: tz })}
        />
      </KeyValueRow>

      {posture === 'spoof' && eff?.locale && !geoMatchesProxy && cell.geoCountry && (
        <div className="identity__telltale" role="note">
          <WarningIcon size={12} aria-hidden />
          Spoofed location ({cell.geoCountry}) doesn&apos;t match the proxy&apos;s exit country — a common proxy tell.
        </div>
      )}
    </>
  )
}
