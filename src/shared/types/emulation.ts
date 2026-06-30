/** Per-cell rendering emulation: off (default), force mobile, or force desktop. */
export type EmulationMode = 'off' | 'mobile' | 'desktop'
export interface SetEmulationModeArgs { mode: EmulationMode }
export interface EmulationModeStatePayload { mode: EmulationMode }

/** Viewport emulation: render cells at a target width, scaled to fit. */
export interface SetViewportWidthArgs { width: number } // 0 = auto (off)
export interface ViewportStatePayload { width: number }

/** Location override: spoof browser geolocation + locale to a city. */
export interface SetLocationArgs { locationId: string | null } // null = AUTO (per-cell match)
/** M-13: per-cell location override — a city id, or null to reset to AUTO/inherit. */
export interface CellSetLocationArgs { slotIndex: number; locationId: string | null }
export interface LocationStatePayload { locationId: string | null }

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
