/** Per-cell rendering emulation: off (default), force mobile, or force desktop. */
export type EmulationMode = 'off' | 'mobile' | 'desktop'
export interface SetEmulationModeArgs { mode: EmulationMode }
export interface EmulationModeStatePayload { mode: EmulationMode }

/** Viewport emulation: render cells at a target width, scaled to fit. */
export interface SetViewportWidthArgs { width: number } // 0 = auto (off)
export interface ViewportStatePayload { width: number }

// ── DevTools-Sensors-style decoupled identity ─────────────────────────────────
// A structured cell identity: geolocation posture + source, language locale, and
// timezone as independent axes, each supporting "inherit" (undefined). Applied via
// the same CDP Emulation.* commands Chrome DevTools uses. Used identically at the
// global scope and per-cell.

/** Geolocation permission/override posture (mirrors DevTools' Location dropdown):
 *  - 'block'       → deny the geolocation permission (site gets PERMISSION_DENIED). Hardened default.
 *  - 'spoof'       → grant + Emulation.setGeolocationOverride({lat,lng,accuracy}) (fake coords).
 *  - 'unavailable' → grant + Emulation.setGeolocationOverride({}) (POSITION_UNAVAILABLE). */
export type GeoPosture = 'block' | 'spoof' | 'unavailable'

/** Where the coordinates come from when posture === 'spoof'. */
export type GeoSource =
  | { kind: 'preset'; presetId: string }
  | { kind: 'custom'; lat: number; lng: number; accuracy?: number; label?: string; country?: string }

/** Per-axis authoring locks: a locked axis is preserved when a preset city is
 *  applied (so switching cities keeps a locked locale / latitude). */
export interface IdentityLocks { geo?: boolean; locale?: boolean; timezone?: boolean }

/** A cell's identity config (global or per-cell). Every axis undefined = inherit
 *  the next scope; at the root the geo posture defaults to 'block'. */
export interface IdentityConfig {
  geoPosture?: GeoPosture
  geoSource?: GeoSource            // required iff geoPosture === 'spoof'
  locale?: string | 'auto'        // language axis; 'auto' = derive from geo/proxy
  timezone?: string | 'auto'      // explicit = advanced override; else bundled from location
  locks?: IdentityLocks           // authoring aid only — never affects the applied override
}

/** The fully-resolved identity a cell actually applies (all axes concrete). */
export interface ResolvedIdentity {
  geoPosture: GeoPosture
  lat: number | null              // present iff posture === 'spoof'
  lng: number | null
  accuracy: number                // default 60
  locale: string | null           // null = don't override the language axis
  timezone: string | null         // null = don't override the timezone
}

/** One hit from the worldwide city search (offline dataset or geocoder). */
export interface CityHit {
  name: string
  country: string                 // ISO-3166 alpha-2
  admin1?: string                 // region/state name
  lat: number
  lng: number
  timezone: string                // IANA
  /** True when this hit came from the opt-in online geocoder, not the offline set. */
  online?: boolean
}

export interface SetIdentityArgs { identity: IdentityConfig }
export interface CellSetIdentityArgs { slotIndex: number; identity: IdentityConfig | null }
export interface IdentityStatePayload { identity: IdentityConfig }
export interface SearchCitiesArgs { query: string; limit?: number }

/** Pre-launch proxy health test: probe a proxy before committing a cell. */
export interface ProxyTestResult {
  line: string
  ok: boolean
  ip?: string
  geo?: string
  /** 2-letter ISO country code parsed from the probe ('' if unknown). */
  countryCode?: string
  latencyMs?: number
  /** 'invalid' | 'auth' | 'http' | 'timeout' | 'network' */
  error?: string
}
export interface ProxiesTestArgs { lines: string[] }

/**
 * Per-cell override patch. Overrides the global emulation defaults for one
 * cell. `viewportWidth`: null = inherit global, 0 = force auto, >0 = fixed width.
 * `zoomFactor`: page zoom (1 = reset). `device`: null = inherit global, otherwise
 * forces this cell's device class. Omitted keys are left unchanged.
 */
export interface CellOverridePatch {
  slotIndex: number
  viewportWidth?: number | null
  zoomFactor?: number
  device?: EmulationMode | null
}
