/**
 * Renderer-side UI state persisted in localStorage — things that belong to the
 * window's React app (config-panel open/height, last grid size, recently
 * launched URLs) rather than the main-process settings store.
 */

import { RAIL_WIDTH, INSPECTOR_WIDTH } from '../../../shared/constants'
import { type LayoutMode, type GridDir } from '../../../shared/layout'
import type { WorkspaceUiState, EmulationMode } from '../../../shared/types'
import type { WorkspaceExportSelection } from '../../../shared/workspaceExport'
import type { ResultColumnKey, ResultFormat } from './exportData'

const KEY = {
  panelOpen: 'panoptly.panelOpen',
  viewMode: 'panoptly.viewMode',
  splitRatio: 'panoptly.splitRatio',
  panelHeight: 'panoptly.panelHeight',
  grid: 'panoptly.grid',
  recentUrls: 'panoptly.recentUrls',
  emulationMode: 'panoptly.emulationMode',
  viewportWidth: 'panoptly.viewportWidth',
  locationId: 'panoptly.locationId',
  railWidth: 'panoptly.railWidth',
  inspectorWidth: 'panoptly.inspectorWidth',
  gridSizing: 'panoptly.gridSizing',
  railCollapsed: 'panoptly.railCollapsed',
  inspectorCollapsed: 'panoptly.inspectorCollapsed',
  chromeVisible: 'panoptly.chromeVisible',
  showProxyLabels: 'panoptly.showProxyLabels',
  inspectorProxyOpen: 'panoptly.inspectorProxyOpen',
  exitIpFields: 'panoptly.exitIpFields',
  railPresetsOpen: 'panoptly.railPresetsOpen',
  railNotificationsOpen: 'panoptly.railNotificationsOpen',
} as const

/** Which Exit IP rows the inspector shows, by default just today's set (INS — the
 *  user opts extras in via the section's field selector). */
export const EXIT_IP_DEFAULT_FIELDS = ['address', 'geo', 'latency'] as const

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

function getBool(key: string, fallback: boolean): boolean {
  const v = read<unknown>(key, fallback)
  return typeof v === 'boolean' ? v : fallback
}

export function getPanelOpen(fallback: boolean): boolean {
  return getBool(KEY.panelOpen, fallback)
}
export function setPanelOpen(v: boolean): void {
  write(KEY.panelOpen, v)
}

/**
 * Persisted view toggles + side-panel collapse (restart fidelity). The rail /
 * inspector collapse state, the per-cell chrome visibility, and the proxy-label
 * emphasis all survive a restart now. (Chrome visibility is also pushed to main on
 * load so the native cell views inset to match.)
 */
export function getRailCollapsed(): boolean {
  return getBool(KEY.railCollapsed, false)
}
export function setRailCollapsed(v: boolean): void {
  write(KEY.railCollapsed, v)
}
export function getInspectorCollapsed(): boolean {
  return getBool(KEY.inspectorCollapsed, false)
}
export function setInspectorCollapsed(v: boolean): void {
  write(KEY.inspectorCollapsed, v)
}
export function getChromeVisible(): boolean {
  return getBool(KEY.chromeVisible, true)
}
export function setChromeVisible(v: boolean): void {
  write(KEY.chromeVisible, v)
}
export function getShowProxyLabels(): boolean {
  return getBool(KEY.showProxyLabels, false)
}
export function setShowProxyLabels(v: boolean): void {
  write(KEY.showProxyLabels, v)
}
/** Inspector Proxy-section open/closed. `undefined` = the user hasn't chosen, so
 *  the caller applies the per-cell default (open for a proxied cell, collapsed
 *  for a no-proxy one — INS-02, so no-proxy users aren't shown proxy checks). */
export function getInspectorProxyOpen(): boolean | undefined {
  const v = read<unknown>(KEY.inspectorProxyOpen, undefined)
  return typeof v === 'boolean' ? v : undefined
}
export function setInspectorProxyOpen(v: boolean): void {
  write(KEY.inspectorProxyOpen, v)
}

/** Workspace-rail section collapse state (Launch presets + Notifications).
 *  Default open — persisted so a user who collapses a section keeps it that way. */
export function getRailPresetsOpen(): boolean {
  return getBool(KEY.railPresetsOpen, true)
}
export function setRailPresetsOpen(v: boolean): void {
  write(KEY.railPresetsOpen, v)
}
export function getRailNotificationsOpen(): boolean {
  return getBool(KEY.railNotificationsOpen, true)
}
export function setRailNotificationsOpen(v: boolean): void {
  write(KEY.railNotificationsOpen, v)
}

/** The chosen Exit IP field keys (order is fixed by the catalog, not this list). */
export function getExitIpFields(): string[] {
  const v = read<unknown>(KEY.exitIpFields, undefined)
  return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : [...EXIT_IP_DEFAULT_FIELDS]
}
export function setExitIpFields(v: string[]): void {
  write(KEY.exitIpFields, v)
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
 * defaults and persist the chosen width.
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

/** Grid sizing mode + reading/scroll direction (the ▦ Fit ▾ menu). Page and
 *  scroll offset are transient (not persisted; reset whenever mode/grid change). */
export interface GridSizingPref {
  mode: LayoutMode
  dir: GridDir
}
const GRID_SIZING_DEFAULT: GridSizingPref = { mode: 'fit', dir: 'vertical' }
export function getGridSizing(): GridSizingPref {
  const v = read<unknown>(KEY.gridSizing, null)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    // Forward shape: { mode: fit|pages|scroll, dir: vertical|horizontal }.
    const mode = o.mode === 'fit' || o.mode === 'pages' || o.mode === 'scroll' ? o.mode : 'fit'
    const dir = o.dir === 'horizontal' ? 'horizontal' : 'vertical'
    return { mode, dir }
  }
  return { ...GRID_SIZING_DEFAULT }
}
export function setGridSizing(v: GridSizingPref): void {
  write(KEY.gridSizing, { mode: v.mode, dir: v.dir })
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

/** Global emulation render mode (off/mobile/desktop). Persists across restarts. */
export function getEmulationMode(): EmulationMode {
  const v = read<unknown>(KEY.emulationMode, 'off')
  return v === 'mobile' || v === 'desktop' ? v : 'off'
}
export function setEmulationMode(mode: EmulationMode): void {
  write(KEY.emulationMode, mode)
}

/** Global viewport-emulation width. 0 = auto. Persists across restarts. */
export function getViewportWidth(): number {
  const v = read<unknown>(KEY.viewportWidth, 0)
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0
}
export function setViewportWidth(width: number): void {
  write(KEY.viewportWidth, width)
}

/** Global location-override id. null = off. Persists across restarts. */
export function getLocationId(): string | null {
  const v = read<unknown>(KEY.locationId, null)
  return typeof v === 'string' && v.length > 0 ? v : null
}
export function setLocationId(id: string | null): void {
  write(KEY.locationId, id)
}

/**
 * Collect the current view/table UI state from localStorage (the persisted truth)
 * into a WorkspaceUiState for a workspace save. App also pushes its live values, but
 * this is the canonical shape.
 */
export function collectWorkspaceUiState(): WorkspaceUiState {
  const grid = getLastGrid()
  const cols = getTableColumns()
  return {
    viewMode: getViewMode('grid'),
    splitRatio: getSplitRatio(),
    gridSizing: getGridSizing(),
    cols: grid?.cols,
    rows: grid?.rows,
    railWidth: getRailWidth(),
    railCollapsed: getRailCollapsed(),
    inspectorWidth: getInspectorWidth(),
    inspectorCollapsed: getInspectorCollapsed(),
    panelHeight: getPanelHeight(),
    chromeVisible: getChromeVisible(),
    showProxyLabels: getShowProxyLabels(),
    table: { hidden: cols.hidden, order: cols.order, widths: cols.widths },
    emulation: { mode: getEmulationMode(), viewportWidth: getViewportWidth(), locationId: getLocationId() },
  }
}

/**
 * Apply a restored workspace's UI state to localStorage (so the next read/init
 * reflects it). Each field is optional — an absent field keeps the current value.
 * The caller reloads the renderer afterward to re-init the hooks from this state.
 */
export function applyWorkspaceUiState(ui: WorkspaceUiState | undefined): void {
  if (!ui || typeof ui !== 'object') return
  if (ui.viewMode === 'grid' || ui.viewMode === 'split' || ui.viewMode === 'table') setViewMode(ui.viewMode)
  if (typeof ui.splitRatio === 'number') setSplitRatio(ui.splitRatio)
  if (ui.gridSizing) setGridSizing(ui.gridSizing)
  if (typeof ui.cols === 'number' && typeof ui.rows === 'number') setLastGrid(ui.rows, ui.cols)
  if (typeof ui.railWidth === 'number') setRailWidth(ui.railWidth)
  if (typeof ui.railCollapsed === 'boolean') setRailCollapsed(ui.railCollapsed)
  if (typeof ui.inspectorWidth === 'number') setInspectorWidth(ui.inspectorWidth)
  if (typeof ui.inspectorCollapsed === 'boolean') setInspectorCollapsed(ui.inspectorCollapsed)
  if (typeof ui.panelHeight === 'number') setPanelHeight(ui.panelHeight)
  if (typeof ui.chromeVisible === 'boolean') setChromeVisible(ui.chromeVisible)
  if (typeof ui.showProxyLabels === 'boolean') setShowProxyLabels(ui.showProxyLabels)
  if (ui.table && typeof ui.table === 'object') {
    setTableColumns({ hidden: ui.table.hidden ?? [], widths: ui.table.widths ?? {}, order: ui.table.order })
  }
  if (ui.emulation && typeof ui.emulation === 'object') {
    if (ui.emulation.mode === 'mobile' || ui.emulation.mode === 'desktop' || ui.emulation.mode === 'off')
      setEmulationMode(ui.emulation.mode)
    if (typeof ui.emulation.viewportWidth === 'number') setViewportWidth(ui.emulation.viewportWidth)
    setLocationId(ui.emulation.locationId ?? null)
  }
}

/**
 * The workspace-save field selection (which fields travel in an exported file),
 * remembered across sessions. Merged over the passed default so a newly-added field
 * defaults on rather than silently off.
 */
export function getExportSelection(fallback: WorkspaceExportSelection): WorkspaceExportSelection {
  const v = read<unknown>('panoptly.exportSelection', null)
  if (v && typeof v === 'object') return { ...fallback, ...(v as Partial<WorkspaceExportSelection>) }
  return fallback
}
export function setExportSelection(sel: WorkspaceExportSelection): void {
  write('panoptly.exportSelection', sel)
}

/**
 * The Export Results dialog's column/format/liveOnly choice, remembered across
 * sessions (DLG-03) — mirrors the Export Workspace pattern above so a repeated
 * QA-loop export doesn't have to re-tick the same columns every run. Merged over
 * the passed default so a newly-added column defaults on.
 */
export interface ResultsExportPrefs {
  cols: Partial<Record<ResultColumnKey, boolean>>
  format: ResultFormat
  liveOnly: boolean
}
export function getResultsExportPrefs(fallback: ResultsExportPrefs): ResultsExportPrefs {
  const v = read<unknown>('panoptly.resultsExportPrefs', null)
  if (v && typeof v === 'object') {
    const p = v as Partial<ResultsExportPrefs>
    return {
      cols: { ...fallback.cols, ...(p.cols ?? {}) },
      format: p.format ?? fallback.format,
      liveOnly: p.liveOnly ?? fallback.liveOnly,
    }
  }
  return fallback
}
export function setResultsExportPrefs(prefs: ResultsExportPrefs): void {
  write('panoptly.resultsExportPrefs', prefs)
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
