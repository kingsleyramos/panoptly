import type { SearchCellRow, SearchMatchField } from './searchCells'
import type { TableFilter } from '../table/filter'
import type { ViewMode, GridSizingPref } from '../lib/uiState'
import type { EmulationMode } from '../../../shared/types'

/** Retained for App.tsx's controlled-menu state. The flat toolbar no longer
 *  uses a hover-switched menu bar, but the prop contract is unchanged. */
export type MenuId = 'file' | 'cells' | 'layout' | 'view' | 'help'

export interface AppShellProps {
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
  /** Active cells placed in the grid — Fit mode auto-grows rows to ceil(count/cols),
   *  so the Rows stepper shows that effective value instead of the stored R window. */
  gridCount: number
  /** Grid sizing mode + direction (the ▦ Fit ▾ menu). */
  gridSizing: GridSizingPref
  onSetGridSizing: (next: GridSizingPref) => void
  workspaceName: string
  filterText: string
  onFilterText: (v: string) => void
  /** Normalized searchable rows for the live-search dropdown (active cells). */
  searchCells: SearchCellRow[]
  /** Pick a search result: select that cell (inspector) + scroll it into view. */
  onSearchSelect: (slot: number) => void
  /** Whether the current query has been committed (Enter) as a grid filter. */
  searchCommitted: boolean
  /** Commit the live query as a grid filter (drives the `⌕ N of M` scope chip). */
  onCommitSearch: () => void
  /** Clear the query + committed filter (the field ✕, Esc, or the scope chip ✕). */
  onClearSearch: () => void
  tableFilter: TableFilter
  onTableFilterChange: (f: TableFilter) => void
  /** Open the Import sheet ("Launch from list"). The Launch button is a launch
   *  control, not a home for managing a list of URLs/proxies — that lives in the
   *  Import overlay. */
  onOpenImport: () => void
  /** A multi-wave batch launch is in flight — the Launch button becomes a Stop
   *  control (#3/#9) that cancels the remaining waves. */
  launchActive: boolean
  /** Progress of that batch (cells launched so far / total) for the Stop button. */
  launchDone: number
  launchTotal: number
  /** Cancel the in-flight batch launch (stops the remaining waves). */
  onCancelLaunch: () => void
  /** Reset the grid (closes all cells) — behind a confirm. */
  onResetGrid: () => void
  /** Activate every parked cell (remount each into its own slot). */
  onActivateAllParked: () => void
  /** Delete every parked cell's saved session (with one shared Undo window). */
  onDeleteAllParked: () => void
  /** Number of active cells (live + not-yet-launched). 0 → Reset disabled; also
   *  the Fit-mode lower bound for the grid stepper. */
  activeCells: number
  /** Grid select mode (▤ Select): multi-select cells for bulk actions. */
  selectMode: boolean
  onToggleSelectMode: () => void
  /** Active main view: Grid (cells) / Split (table over grid) / Table (rows). */
  viewMode: ViewMode
  onViewModeChange: (v: ViewMode) => void
  showProxyLabels: boolean
  onToggleProxyLabels: () => void
  chromeVisible: boolean
  onToggleChrome: () => void
  columnToggles: { id: string; label: string; visible: boolean }[]
  onToggleColumn: (id: string) => void
  onReorderColumns: (order: string[]) => void
  onResetTableColumns: () => void
  anyMuted: boolean
  onToggleMuteAll: () => void
  mirrorEnabled: boolean
  mirrorLeaderSlot: number | null
  liveCount: number
  onToggleMirror: () => void
  onMirrorNav: (action: 'back' | 'forward' | 'reload') => void
  emulationMode: EmulationMode
  onSetEmulationMode: (mode: EmulationMode) => void
  viewportWidth: number
  onSetViewportWidth: (width: number) => void
  locationId: string | null
  onSetLocation: (locationId: string | null) => void
  isMaximized: boolean
  isFullScreen: boolean
  statusCounts: { live: number; loading: number; idle: number; dead: number; crashed: number; proxyDead: number; proxyLeak: number; parked: number }
  openMenu: MenuId | null
  onMenuOpenChange: (id: MenuId, open: boolean) => void
  switchMenu: (id: MenuId) => void
  onOverlayOpenChange: (open: boolean) => void
  onExportWorkspace: () => void
  onExportResults: () => void
  onCopyIps: () => void
  openSettings: () => void
  onNewSession: () => void
  /** Slot expanded to fill the grid (Solo), or null. Surfaced as a view-bar chip
   *  (GRID-10) since nothing may overlay the native cell views. */
  soloedSlot: number | null
  onExitSolo: () => void
}

/** Derived live-search state shared by the toolbar's SearchBox (the dropdown) and
 *  the view bar's committed `⌕ N of M` scope chip. Computed once in AppShell so
 *  the two stay in lockstep. */
export interface SearchData {
  /** Trimmed query string ('' when the box is empty). */
  query: string
  /** Every active cell whose query field matches (with which field hit). */
  hits: { row: SearchCellRow; field: SearchMatchField }[]
  /** Number of matches (N in "N of M cells"). */
  matchCount: number
  /** Searchable population (M in "N of M cells"). */
  totalCells: number
}
