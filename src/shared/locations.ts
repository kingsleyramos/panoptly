// Location overrides — a small built-in set of cities the user can pick to
// make every cell "appear" somewhere else: the browser Geolocation API is
// spoofed to the city's lat/long and the Accept-Language header is set to a
// matching locale. NOTE: this overrides the *browser* location signal only —
// IP-based geolocation still follows each cell's proxy exit IP.

import type {
  IdentityConfig,
  IdentityLocks,
  GeoPosture,
  GeoSource,
  ResolvedIdentity,
} from './types/emulation'

export interface Location {
  /** Stable id used for persistence + IPC. */
  id: string
  /** Human label shown in the picker. */
  label: string
  lat: number
  lng: number
  /** BCP-47 language tag sent as Accept-Language / navigator.language. */
  locale: string
  /** IANA timezone (e.g. "Asia/Tokyo"). Applied to the cell's JS clock via CDP so
   *  Intl.DateTimeFormat / Date report a zone consistent with the spoofed location —
   *  anti-fraud scripts cross-check IP geolocation against the browser timezone, so
   *  a Tokyo proxy reporting America/New_York is a textbook "this is proxied" flag (H-4). */
  timezone: string
}

// Curated major cities across regions. Kept intentionally small; geocoding an
// arbitrary "city, state, country" is a future enhancement (needs a geocoder).
export const LOCATIONS: Location[] = [
  { id: 'us-ny', label: 'New York, USA', lat: 40.7128, lng: -74.006, locale: 'en-US', timezone: 'America/New_York' },
  { id: 'us-la', label: 'Los Angeles, USA', lat: 34.0522, lng: -118.2437, locale: 'en-US', timezone: 'America/Los_Angeles' },
  { id: 'us-chi', label: 'Chicago, USA', lat: 41.8781, lng: -87.6298, locale: 'en-US', timezone: 'America/Chicago' },
  { id: 'ca-tor', label: 'Toronto, Canada', lat: 43.6532, lng: -79.3832, locale: 'en-CA', timezone: 'America/Toronto' },
  { id: 'uk-lon', label: 'London, UK', lat: 51.5074, lng: -0.1278, locale: 'en-GB', timezone: 'Europe/London' },
  { id: 'fr-par', label: 'Paris, France', lat: 48.8566, lng: 2.3522, locale: 'fr-FR', timezone: 'Europe/Paris' },
  { id: 'de-ber', label: 'Berlin, Germany', lat: 52.52, lng: 13.405, locale: 'de-DE', timezone: 'Europe/Berlin' },
  { id: 'de-fra', label: 'Frankfurt, Germany', lat: 50.1109, lng: 8.6821, locale: 'de-DE', timezone: 'Europe/Berlin' },
  { id: 'es-mad', label: 'Madrid, Spain', lat: 40.4168, lng: -3.7038, locale: 'es-ES', timezone: 'Europe/Madrid' },
  { id: 'it-mil', label: 'Milan, Italy', lat: 45.4642, lng: 9.19, locale: 'it-IT', timezone: 'Europe/Rome' },
  { id: 'nl-ams', label: 'Amsterdam, Netherlands', lat: 52.3676, lng: 4.9041, locale: 'nl-NL', timezone: 'Europe/Amsterdam' },
  { id: 'se-sto', label: 'Stockholm, Sweden', lat: 59.3293, lng: 18.0686, locale: 'sv-SE', timezone: 'Europe/Stockholm' },
  { id: 'tr-ist', label: 'Istanbul, Türkiye', lat: 41.0082, lng: 28.9784, locale: 'tr-TR', timezone: 'Europe/Istanbul' },
  { id: 'ru-mos', label: 'Moscow, Russia', lat: 55.7558, lng: 37.6173, locale: 'ru-RU', timezone: 'Europe/Moscow' },
  { id: 'ae-dxb', label: 'Dubai, UAE', lat: 25.2048, lng: 55.2708, locale: 'ar-AE', timezone: 'Asia/Dubai' },
  { id: 'in-mum', label: 'Mumbai, India', lat: 19.076, lng: 72.8777, locale: 'en-IN', timezone: 'Asia/Kolkata' },
  { id: 'sg-sin', label: 'Singapore', lat: 1.3521, lng: 103.8198, locale: 'en-SG', timezone: 'Asia/Singapore' },
  { id: 'hk-hkg', label: 'Hong Kong', lat: 22.3193, lng: 114.1694, locale: 'zh-HK', timezone: 'Asia/Hong_Kong' },
  { id: 'jp-tyo', label: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503, locale: 'ja-JP', timezone: 'Asia/Tokyo' },
  { id: 'kr-sel', label: 'Seoul, South Korea', lat: 37.5665, lng: 126.978, locale: 'ko-KR', timezone: 'Asia/Seoul' },
  { id: 'au-syd', label: 'Sydney, Australia', lat: -33.8688, lng: 151.2093, locale: 'en-AU', timezone: 'Australia/Sydney' },
  { id: 'br-sao', label: 'São Paulo, Brazil', lat: -23.5505, lng: -46.6333, locale: 'pt-BR', timezone: 'America/Sao_Paulo' },
  { id: 'mx-mex', label: 'Mexico City, Mexico', lat: 19.4326, lng: -99.1332, locale: 'es-MX', timezone: 'America/Mexico_City' },
  { id: 'za-jnb', label: 'Johannesburg, South Africa', lat: -26.2041, lng: 28.0473, locale: 'en-ZA', timezone: 'Africa/Johannesburg' },
]

export function findLocation(id: string | null | undefined): Location | null {
  if (!id) return null
  return LOCATIONS.find((l) => l.id === id) ?? null
}

/** A location's ISO country code, derived from its locale (e.g. 'ja-JP' → 'JP'). */
export function locationCountry(loc: Location): string {
  return (loc.locale.split('-')[1] ?? '').toUpperCase()
}

/**
 * M-13: pick a built-in location whose country matches a proxy's exit country code,
 * so a cell can AUTO-spoof an identity consistent with its own proxy (a JP proxy →
 * Tokyo geo/locale/timezone) instead of all cells sharing one global location. Falls
 * back to null when no built-in city covers that country (then no spoof is applied).
 */
export function locationForCountry(countryCode: string | null | undefined): Location | null {
  const cc = (countryCode ?? '').toUpperCase()
  if (!/^[A-Z]{2}$/.test(cc)) return null
  return LOCATIONS.find((l) => locationCountry(l) === cc) ?? null
}

/**
 * Build the document-start script that overrides `navigator.language` /
 * `navigator.languages` to the location's locale (M-4). The header `Accept-Language`
 * is spoofed elsewhere; without this the JS-readable locale still reports the host's,
 * a detectable contradiction. Run at document-start (via CDP
 * addScriptToEvaluateOnNewDocument) so it lands before page scripts read it. The
 * locale is validated to a BCP-47-ish shape so there's no injection surface.
 */
export function buildLanguageInjection(locale: string): string {
  const safe = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(locale) ? locale : 'en-US'
  const base = JSON.stringify(safe)
  const primary = JSON.stringify(safe.split('-')[0])
  return `(() => {
  try {
    const langs = Object.freeze([${base}, ${primary}]);
    Object.defineProperty(Navigator.prototype, 'language', { get: () => ${base}, configurable: true });
    Object.defineProperty(Navigator.prototype, 'languages', { get: () => langs, configurable: true });
  } catch (e) {}
})();`
}

// ── DevTools-Sensors-style decoupled identity helpers ─────────────────────────
// Pure (no Electron) so they can be unit-tested and reused in main + renderer.

const BCP47_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/
const DEFAULT_ACCURACY = 60

const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

let TZ_SET: Set<string> | null = null
/** True when `tz` is a valid IANA zone. Prefers Intl.supportedValuesOf when the
 *  runtime provides it; otherwise falls back to a shape check. */
export function isValidTimezone(tz: string): boolean {
  if (typeof tz !== 'string' || !tz) return false
  if (tz === 'UTC') return true // not always listed by supportedValuesOf, but always valid
  try {
    if (TZ_SET === null) {
      const sv = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf
      TZ_SET = new Set(typeof sv === 'function' ? sv('timeZone') : [])
    }
    if (TZ_SET.size) return TZ_SET.has(tz)
  } catch { /* fall through to shape check */ }
  return /^[A-Za-z]+(?:\/[A-Za-z0-9_+-]+)+$/.test(tz)
}

/**
 * Resolve an IdentityConfig (already merged across scopes) against an AUTO
 * location (derived from the cell's proxy country) into the concrete overrides a
 * cell applies. Per-axis:
 *  - geo: posture defaults to 'block'; but an unset posture with NO explicit
 *    geoSource and an autoLoc present ⇒ spoof-to-proxy (preserves M-1/M-13).
 *  - locale/timezone: explicit value wins; 'auto' pulls from autoLoc; undefined
 *    derives from a preset geoSource, else from autoLoc only when geo is unset.
 */
export function resolveIdentity(cfg: IdentityConfig, autoLoc: Location | null): ResolvedIdentity {
  const presetLoc = cfg.geoSource?.kind === 'preset' ? findLocation(cfg.geoSource.presetId) : null
  const geoUnset = cfg.geoPosture === undefined && !cfg.geoSource

  let posture: GeoPosture = cfg.geoPosture ?? 'block'
  if (geoUnset && autoLoc) posture = 'spoof' // AUTO = spoof-to-proxy
  let lat: number | null = null
  let lng: number | null = null
  let accuracy = DEFAULT_ACCURACY

  if (posture === 'spoof') {
    const src = cfg.geoSource
    if (src?.kind === 'custom') {
      lat = Number(src.lat); lng = Number(src.lng)
      if (isFiniteNum(src.accuracy)) accuracy = src.accuracy
    } else if (src?.kind === 'preset') {
      if (presetLoc) { lat = presetLoc.lat; lng = presetLoc.lng }
    } else if (autoLoc) {
      lat = autoLoc.lat; lng = autoLoc.lng
    }
    // Spoof requested but no usable coords ⇒ fall back to block (never leak real geo).
    if (!isFiniteNum(lat) || !isFiniteNum(lng)) { posture = 'block'; lat = null; lng = null }
  }

  const resolveAxis = (
    v: string | 'auto' | undefined,
    pick: (l: Location) => string,
  ): string | null => {
    if (v === 'auto') return autoLoc ? pick(autoLoc) : null
    if (typeof v === 'string' && v) return v
    // undefined ⇒ inherit: preset bundle, else auto only when geo axis is unset.
    if (presetLoc) return pick(presetLoc)
    if (geoUnset && autoLoc) return pick(autoLoc)
    return null
  }

  return {
    geoPosture: posture,
    lat, lng, accuracy,
    locale: resolveAxis(cfg.locale, (l) => l.locale),
    timezone: resolveAxis(cfg.timezone, (l) => l.timezone),
  }
}

/** Migrate a legacy `locationId` (string|null) to an IdentityConfig. A known id
 *  becomes a spoof of that preset; null / unknown becomes {} (inherit → block). */
export function identityFromLegacyLocationId(id: string | null | undefined): IdentityConfig {
  if (!id || !findLocation(id)) return {}
  return { geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: id } }
}

/** True when the identity carries no explicit axis (fully inherit). */
export function isIdentityEmpty(cfg: IdentityConfig | null | undefined): boolean {
  if (!cfg) return true
  return cfg.geoPosture === undefined && !cfg.geoSource && cfg.locale === undefined && cfg.timezone === undefined
}

/** Validate untrusted identity input so it never reaches CDP raw. Drops any axis
 *  that fails validation (rather than throwing), coerces locks to booleans. */
export function sanitizeIdentityConfig(raw: unknown): IdentityConfig {
  if (!raw || typeof raw !== 'object') return {}
  const r = raw as Record<string, unknown>
  const out: IdentityConfig = {}

  if (r.geoPosture === 'block' || r.geoPosture === 'spoof' || r.geoPosture === 'unavailable') {
    out.geoPosture = r.geoPosture
  }

  const gs = r.geoSource as Record<string, unknown> | undefined
  if (gs && typeof gs === 'object') {
    if (gs.kind === 'preset' && typeof gs.presetId === 'string' && findLocation(gs.presetId)) {
      out.geoSource = { kind: 'preset', presetId: gs.presetId }
    } else if (gs.kind === 'custom' && isFiniteNum(gs.lat) && isFiniteNum(gs.lng)) {
      const cs: GeoSource = { kind: 'custom', lat: clamp(gs.lat, -90, 90), lng: clamp(gs.lng, -180, 180) }
      if (isFiniteNum(gs.accuracy)) cs.accuracy = Math.max(0, gs.accuracy)
      if (typeof gs.label === 'string') cs.label = gs.label.slice(0, 120)
      if (typeof gs.country === 'string' && /^[A-Za-z]{2}$/.test(gs.country)) cs.country = gs.country.toUpperCase()
      out.geoSource = cs
    }
  }

  if (r.locale === 'auto') out.locale = 'auto'
  else if (typeof r.locale === 'string' && BCP47_RE.test(r.locale)) out.locale = r.locale

  if (r.timezone === 'auto') out.timezone = 'auto'
  else if (typeof r.timezone === 'string' && isValidTimezone(r.timezone)) out.timezone = r.timezone

  const lk = r.locks as Record<string, unknown> | undefined
  if (lk && typeof lk === 'object') {
    const locks: IdentityLocks = {}
    if (lk.geo === true) locks.geo = true
    if (lk.locale === true) locks.locale = true
    if (lk.timezone === true) locks.timezone = true
    if (locks.geo || locks.locale || locks.timezone) out.locks = locks
  }

  return out
}

/** Lock-aware merge of a preset city into an identity: fills geoSource/locale/
 *  timezone from the preset only for axes NOT marked locked. Picking a city
 *  turns geo posture to 'spoof' unless the geo axis is locked. */
export function applyPresetToIdentity(cfg: IdentityConfig, presetId: string): IdentityConfig {
  const loc = findLocation(presetId)
  if (!loc) return cfg
  const locks = cfg.locks ?? {}
  const next: IdentityConfig = { ...cfg }
  if (!locks.geo) { next.geoPosture = 'spoof'; next.geoSource = { kind: 'preset', presetId } }
  if (!locks.locale) next.locale = loc.locale
  if (!locks.timezone) next.timezone = loc.timezone
  return next
}

/** Lock-aware merge of an arbitrary city (custom coords + derived locale/tz) into
 *  an identity — used by the worldwide city search. `locale` is derived by the
 *  caller (country→locale) to avoid a circular import. */
export function applyCityToIdentity(
  cfg: IdentityConfig,
  city: { lat: number; lng: number; timezone?: string; label?: string; country?: string },
  locale: string | null,
): IdentityConfig {
  const locks = cfg.locks ?? {}
  const next: IdentityConfig = { ...cfg }
  if (!locks.geo) {
    next.geoPosture = 'spoof'
    next.geoSource = { kind: 'custom', lat: city.lat, lng: city.lng, label: city.label, country: city.country }
  }
  if (!locks.locale && locale) next.locale = locale
  if (!locks.timezone && city.timezone) next.timezone = city.timezone
  return next
}

/** A short human label for a resolved identity, e.g. "Spoof · Tokyo · fr-FR" or
 *  "Block". Used by the footer + inspector. `geoLabel` is the display name for the
 *  active geo source (preset label / custom label / auto city), if any. */
export function describeIdentity(r: ResolvedIdentity, geoLabel: string | null): string {
  if (r.geoPosture === 'block') return r.locale ? `Block · ${r.locale}` : 'Block'
  const parts: string[] = [r.geoPosture === 'unavailable' ? 'Unavailable' : 'Spoof']
  if (geoLabel) parts.push(geoLabel)
  if (r.locale) parts.push(r.locale)
  return parts.join(' · ')
}
