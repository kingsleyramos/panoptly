/**
 * Renderer-side UI state persisted in localStorage — things that belong to the
 * window's React app (config-panel open/height, last grid size, recently
 * launched URLs) rather than the main-process settings store.
 */

import { RAIL_WIDTH, INSPECTOR_WIDTH } from '../../../shared/constants'
import { CELL_SIZE_MIN, CELL_SIZE_MAX, type GridSizingMode } from '../../../shared/layout'

const KEY = {
  panelOpen: 'panoptly.panelOpen',
  viewMode: 'panoptly.viewMode',
  splitRatio: 'panoptly.splitRatio',
  panelHeight: 'panoptly.panelHeight',
  grid: 'panoptly.grid',
  recentUrls: 'panoptly.recentUrls',
  viewportWidth: 'panoptly.viewportWidth',
  locationId: 'panoptly.locationId',
  launchUrl: 'panoptly.launchUrl',
  proxyText: 'panoptly.proxyText',
  railWidth: 'panoptly.railWidth',
  inspectorWidth: 'panoptly.inspectorWidth',
  gridSizing: 'panoptly.gridSizing',
} as const

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota / availability errors — persistence is best-effort.
  }
}

export function getPanelOpen(fallback: boolean): boolean {
  const v = read<unknown>(KEY.panelOpen, fallback)
  return typeof v === 'boolean' ? v : fallback
}
export function setPanelOpen(v: boolean): void {
  write(KEY.panelOpen, v)
}

/** The three main view modes (scope-bar Grid / Split / Table segmented control). */
export type ViewMode = 'grid' | 'split' | 'table'

/**
 * Restore the last view mode. Falls back to the legacy `panelOpen` boolean
 * (open = table, closed = grid) so an upgrade from the 2-way toggle lands the
 * user where they left off.
 */
export function getViewMode(fallback: ViewMode): ViewMode {
  const v = read<unknown>(KEY.viewMode, null)
  if (v === 'grid' || v === 'split' || v === 'table') return v
  const legacy = read<unknown>(KEY.panelOpen, null)
  if (typeof legacy === 'boolean') return legacy ? 'table' : 'grid'
  return fallback
}
export function setViewMode(v: ViewMode): void {
  write(KEY.viewMode, v)
  // Keep the legacy key in sync so a downgrade still restores grid vs table.
  write(KEY.panelOpen, v === 'table')
}

/** Split view: the table pane's share of the content area (clamped). */
export const SPLIT_RATIO_MIN = 0.15
export const SPLIT_RATIO_MAX = 0.85
export const SPLIT_RATIO_DEFAULT = 0.5
export function clampSplitRatio(r: number): number {
  return Math.min(SPLIT_RATIO_MAX, Math.max(SPLIT_RATIO_MIN, r))
}
export function getSplitRatio(): number {
  const v = read<unknown>(KEY.splitRatio, SPLIT_RATIO_DEFAULT)
  return typeof v === 'number' && Number.isFinite(v) ? clampSplitRatio(v) : SPLIT_RATIO_DEFAULT
}
export function setSplitRatio(v: number): void {
  write(KEY.splitRatio, clampSplitRatio(v))
}

/**
 * Resizable side panels (rail + inspector). The design fixes these at 212 / 304
 * px; the owner asked for drag-resize, so we clamp to a sane band around those
 * defaults and persist the chosen width. See docs/design-requests.md (DR-15).
 */
export const RAIL_WIDTH_MIN = 168
export const RAIL_WIDTH_MAX = 340
export const INSPECTOR_WIDTH_MIN = 248
export const INSPECTOR_WIDTH_MAX = 440
export function clampRailWidth(w: number): number {
  return Math.min(RAIL_WIDTH_MAX, Math.max(RAIL_WIDTH_MIN, Math.round(w)))
}
export function clampInspectorWidth(w: number): number {
  return Math.min(INSPECTOR_WIDTH_MAX, Math.max(INSPECTOR_WIDTH_MIN, Math.round(w)))
}
export function getRailWidth(): number {
  const v = read<unknown>(KEY.railWidth, RAIL_WIDTH)
  return typeof v === 'number' && Number.isFinite(v) ? clampRailWidth(v) : RAIL_WIDTH
}
export function setRailWidth(v: number): void {
  write(KEY.railWidth, clampRailWidth(v))
}
export function getInspectorWidth(): number {
  const v = read<unknown>(KEY.inspectorWidth, INSPECTOR_WIDTH)
  return typeof v === 'number' && Number.isFinite(v) ? clampInspectorWidth(v) : INSPECTOR_WIDTH
}
export function setInspectorWidth(v: number): void {
  write(KEY.inspectorWidth, clampInspectorWidth(v))
}

/** Grid sizing mode + locked cell size (the ⛶ menu). Scroll offset is transient
 *  (not persisted; reset whenever the mode or grid changes). */
export interface GridSizingPref {
  mode: GridSizingMode
  cellW: number
  cellH: number
}
const GRID_SIZING_DEFAULT: GridSizingPref = { mode: 'fit', cellW: 360, cellH: 260 }
function clampCell(n: number, fb: number): number {
  return Number.isFinite(n) ? Math.min(CELL_SIZE_MAX, Math.max(CELL_SIZE_MIN, Math.round(n))) : fb
}
export function getGridSizing(): GridSizingPref {
  const v = read<unknown>(KEY.gridSizing, null)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    const mode = o.mode
    if (mode === 'fit' || mode === 'horizontal' || mode === 'vertical' || mode === 'free') {
      return {
        mode,
        cellW: clampCell(o.cellW as number, GRID_SIZING_DEFAULT.cellW),
        cellH: clampCell(o.cellH as number, GRID_SIZING_DEFAULT.cellH),
      }
    }
  }
  return { ...GRID_SIZING_DEFAULT }
}
export function setGridSizing(v: GridSizingPref): void {
  write(KEY.gridSizing, { mode: v.mode, cellW: clampCell(v.cellW, GRID_SIZING_DEFAULT.cellW), cellH: clampCell(v.cellH, GRID_SIZING_DEFAULT.cellH) })
}

export function getPanelHeight(): number | null {
  const v = read<unknown>(KEY.panelHeight, null)
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
export function setPanelHeight(v: number): void {
  write(KEY.panelHeight, v)
}

export interface SavedGrid {
  rows: number
  cols: number
}
export function getLastGrid(): SavedGrid | null {
  const v = read<unknown>(KEY.grid, null)
  if (v && typeof v === 'object') {
    const g = v as Record<string, unknown>
    if (Number.isFinite(g.rows) && Number.isFinite(g.cols)) {
      return { rows: g.rows as number, cols: g.cols as number }
    }
  }
  return null
}
export function setLastGrid(rows: number, cols: number): void {
  write(KEY.grid, { rows, cols })
}

export interface TableColumnPrefs {
  /** Column ids the user has hidden. */
  hidden: string[]
  /** Custom column widths (relative weights) keyed by column id. */
  widths: Record<string, number>
  /** Custom order of the reorderable (optional) columns, by id. */
  order?: string[]
  /** One-time marker that default-hidden columns (stats) were seeded into `hidden`. */
  seededStats?: boolean
}
export function getTableColumns(): TableColumnPrefs {
  const v = read<unknown>('panoptly.tableColumns', null)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    const hidden = Array.isArray(o.hidden) ? o.hidden.filter((x): x is string => typeof x === 'string') : []
    const widths: Record<string, number> = {}
    if (o.widths && typeof o.widths === 'object') {
      for (const [k, w] of Object.entries(o.widths as Record<string, unknown>)) {
        if (Number.isFinite(w)) widths[k] = w as number
      }
    }
    const result: TableColumnPrefs = { hidden, widths }
    if (Array.isArray(o.order)) result.order = o.order.filter((x): x is string => typeof x === 'string')
    if (o.seededStats === true) result.seededStats = true
    return result
  }
  return { hidden: [], widths: {} }
}
export function setTableColumns(p: TableColumnPrefs): void {
  write('panoptly.tableColumns', p)
}

/** Global viewport-emulation width (M12). 0 = auto. Persists across restarts. */
export function getViewportWidth(): number {
  const v = read<unknown>(KEY.viewportWidth, 0)
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
}
export function setViewportWidth(width: number): void {
  write(KEY.viewportWidth, width)
}

/** Global location-override id (M8). null = off. Persists across restarts. */
export function getLocationId(): string | null {
  const v = read<unknown>(KEY.locationId, null)
  return typeof v === 'string' && v.length > 0 ? v : null
}
export function setLocationId(id: string | null): void {
  write(KEY.locationId, id)
}

/** Launch-bar URL — restored on next launch so an accidental close loses nothing. */
export function getSavedLaunchUrl(fallback: string): string {
  const v = read<unknown>(KEY.launchUrl, fallback)
  return typeof v === 'string' ? v : fallback
}
export function persistLaunchUrl(v: string): void {
  write(KEY.launchUrl, v)
}

/** Launch-bar proxy text (the "current proxies"). Restored on next launch. */
export function getSavedProxyText(): string {
  const v = read<unknown>(KEY.proxyText, '')
  return typeof v === 'string' ? v : ''
}
export function persistProxyText(v: string): void {
  write(KEY.proxyText, v)
}

export function getRecentUrls(): string[] {
  const v = read<unknown>(KEY.recentUrls, [])
  return Array.isArray(v) ? v.filter((u): u is string => typeof u === 'string') : []
}
/** Push a URL to the front (dedup, most-recent-first, capped). Returns the new list. */
export function pushRecentUrl(url: string, cap = 20): string[] {
  const u = url.trim()
  if (!u) return getRecentUrls()
  const next = [u, ...getRecentUrls().filter((x) => x !== u)].slice(0, cap)
  write(KEY.recentUrls, next)
  return next
}
