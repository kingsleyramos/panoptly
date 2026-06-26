import * as React from 'react'
import { ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, CheckIcon, ChevronDownIcon, CircleIcon, CloseIcon, CopyIcon, DownloadIcon, DragHandleIcon, FitModeIcon, MinusIcon, PagesModeIcon, ParkIcon, PlusIcon, PointerIcon, ScrollModeIcon, SearchIcon, SelectModeIcon, MuteIcon, ReloadIcon, SettingsIcon, UnmuteIcon, VerifyIcon, WindowMaximizeIcon, FullscreenIcon, ExitFullscreenIcon, type LucideIcon } from '../ui/icons'
import {
  Button,
  IconButton,
  Input,
  Checkbox,
  SegmentedControl,
  Select,
  Dot,
  FilterChip,
  KeyHint,
  Tooltip,
  Popover,
  Dialog,
  DialogContent,
  Menu,
  MenuTrigger,
  MenuContent,
  MenuItem,
  MenuCheckboxItem,
  MenuLabel,
  MenuSeparator,
  cx,
} from '../ui'
import { CHROME_HEIGHT, TOOLBAR_HEIGHT, VIEWBAR_HEIGHT } from '../../../shared/constants'
import { VIEWPORT_PRESETS, clampViewportWidth } from '../../../shared/emulation'
import { LOCATIONS, findLocation } from '../../../shared/locations'
import { FilterControl } from '../table/FilterControl'
import { StatusLegendDialog } from '../surfaces/StatusLegendDialog'
import { STATUS_VAR } from '../lib/cellStatus'
import { matchField, type SearchCellRow, type SearchMatchField } from './searchCells'
import type { TableFilter } from '../table/filter'
import type { ViewMode, GridSizingPref } from '../lib/uiState'
import type { EmulationMode } from '../../../shared/types'
import s from './appshell.module.css'

/** Retained for App.tsx's controlled-menu state. The flat toolbar no longer
 *  uses a hover-switched menu bar, but the prop contract is unchanged. */
export type MenuId = 'file' | 'cells' | 'layout' | 'view' | 'help'

export interface AppShellProps {
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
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
  statusCounts: { live: number; loading: number; idle: number; dead: number; crashed: number; proxyDead: number; parked: number }
  openMenu: MenuId | null
  onMenuOpenChange: (id: MenuId, open: boolean) => void
  switchMenu: (id: MenuId) => void
  onOverlayOpenChange: (open: boolean) => void
  onExportWorkspace: () => void
  onExportResults: () => void
  onCopyIps: () => void
  openSettings: () => void
  onNewSession: () => void
}

const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties
const isMac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Macintosh')

// Live search dropdown copy: which fields the free-text filter spans, and a few
// one-tap example queries that pre-fill the box.
const SEARCH_FIELDS = ['Label', 'Status', 'Country / city', 'Exit IP', 'Proxy host', 'URL', 'Page title']
const SEARCH_EXAMPLES = ['live', 'US', 'gateway.io', '198.51']
// How many result rows the dropdown lists before collapsing to "+ N more".
const SEARCH_RESULT_CAP = 7
const MATCH_BADGE: Record<SearchMatchField, string> = {
  label: 'label',
  status: 'status',
  geo: 'geo',
  ip: 'ip',
  proxy: 'proxy',
  url: 'url',
  title: 'title',
}

/** Highlight every case-insensitive occurrence of `query` inside `text`. */
function Highlighted({ text, query }: { text: string; query: string }): JSX.Element {
  const q = query.trim()
  if (!q) return <>{text}</>
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const parts: JSX.Element[] = []
  let from = 0
  let at = lower.indexOf(needle, from)
  let key = 0
  while (at !== -1) {
    if (at > from) parts.push(<span key={key++}>{text.slice(from, at)}</span>)
    parts.push(
      <span key={key++} className={s['search__highlight']}>
        {text.slice(at, at + needle.length)}
      </span>,
    )
    from = at + needle.length
    at = lower.indexOf(needle, from)
  }
  if (from < text.length) parts.push(<span key={key++}>{text.slice(from)}</span>)
  return <>{parts}</>
}

function SearchResultRow({
  row,
  query,
  field,
  onPick,
}: {
  row: SearchCellRow
  query: string
  field: SearchMatchField
  onPick: () => void
}): JSX.Element {
  const fieldExtra =
    field === 'proxy' ? row.proxyHost :
    field === 'url' ? row.url :
    field === 'title' ? row.pageTitle :
    null
  const secondary = [row.statusLabel, row.geo, row.ip, fieldExtra].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      className={s['search__row']}
      // mousedown (not click) so the row fires before the input's blur closes
      // the panel and unmounts it.
      onMouseDown={(e) => {
        e.preventDefault()
        onPick()
      }}
    >
      <span
        className={cx(s['search__dot'], row.live && s['search__dot--live'])}
        style={{ background: STATUS_VAR[row.statusKey] ?? 'var(--faint)' }}
      />
      <span className={s['search__row-body']}>
        <span className={s['search__row-name']}>
          <Highlighted text={row.label} query={query} />
        </span>
        {secondary && <span className={s['search__row-meta']}>{secondary}</span>}
      </span>
      <span className={s['search__badge']}>{MATCH_BADGE[field]}</span>
    </button>
  )
}

const w = (): typeof window.panoptly.window => window.panoptly.window

// ── Window controls ─────────────────────────────────────────────────────────
function WindowsControls({ isMaximized }: { isMaximized: boolean }): JSX.Element {
  return (
    <div className={s['window-controls']} style={noDrag}>
      <button className={s['window-controls__button']} title="Minimize" aria-label="Minimize" onClick={() => w().minimize()}>
        <MinusIcon size={16} />
      </button>
      <button
        className={s['window-controls__button']}
        title={isMaximized ? 'Restore' : 'Maximize'}
        aria-label={isMaximized ? 'Restore' : 'Maximize'}
        onClick={() => w().maximize()}
      >
        {isMaximized ? <CopyIcon size={13} /> : <WindowMaximizeIcon size={13} />}
      </button>
      <button className={cx(s['window-controls__button'], s['window-controls__button--close'])} title="Close" aria-label="Close" onClick={() => w().close()}>
        <CloseIcon size={16} />
      </button>
    </div>
  )
}

function MacTrafficLights(): JSX.Element {
  return (
    <div className={s['traffic-lights']} style={noDrag}>
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--close'])} title="Close" aria-label="Close" onClick={() => w().close()} />
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--min'])} title="Minimize" aria-label="Minimize" onClick={() => w().minimize()} />
      <button className={cx(s['traffic-lights__dot'], s['traffic-lights__dot--max'])} title="Full screen" aria-label="Full screen" onClick={() => w().toggleFullScreen()} />
    </div>
  )
}

// ── Emulation (mode + viewport + location) ───────────────────────────────────
function EmulationControl({
  emulationMode,
  onSetEmulationMode,
  viewportWidth,
  onSetViewportWidth,
  locationId,
  onSetLocation,
  onOverlayOpenChange,
}: Pick<
  AppShellProps,
  | 'emulationMode'
  | 'onSetEmulationMode'
  | 'viewportWidth'
  | 'onSetViewportWidth'
  | 'locationId'
  | 'onSetLocation'
  | 'onOverlayOpenChange'
>): JSX.Element {
  const [custom, setCustom] = React.useState('')
  const loc = findLocation(locationId)
  const active = emulationMode !== 'off' || viewportWidth > 0 || !!locationId
  const modeLabel = emulationMode === 'mobile' ? 'Mobile' : emulationMode === 'desktop' ? 'Desktop' : 'Auto'
  const label = [modeLabel, viewportWidth > 0 ? `${viewportWidth}px` : null, loc ? loc.label.split(',')[0] : null]
    .filter(Boolean)
    .join(' · ')
  const applyCustom = (): void => {
    const cw = clampViewportWidth(Number(custom))
    if (cw > 0) onSetViewportWidth(cw)
    setCustom('')
  }
  return (
    <Popover
      onOpenChange={onOverlayOpenChange}
      trigger={
        <button className={cx(s['pill-button'], active && s['pill-button--active'])} style={noDrag} aria-label="Emulation (device, viewport, location)">
          <span className={s['pill-button__label']}>Emul</span>
          {label}
          <ChevronDownIcon size={14} />
        </button>
      }
    >
      <div className={s['emulation__popover']}>
        <div className={s['emulation__section']}>
          <span className={s['view-bar__dim-label']}>Render mode (all cells + new launches)</span>
          <SegmentedControl
            aria-label="Render mode"
            value={emulationMode}
            onValueChange={onSetEmulationMode}
            options={[
              { value: 'off', label: 'Auto' },
              { value: 'mobile', label: 'Mobile' },
              { value: 'desktop', label: 'Desktop' },
            ]}
          />
        </div>
        <div className={s['emulation__section']}>
          <span className={s['view-bar__dim-label']}>Viewport width</span>
          <div className={s['emulation__row']}>
            <Select
              aria-label="Viewport width"
              value={String(viewportWidth)}
              onValueChange={(v) => onSetViewportWidth(Number(v))}
              options={[
                { value: '0', label: 'Auto (fit cell)' },
                ...VIEWPORT_PRESETS.map((vp) => ({ value: String(vp), label: `${vp}px` })),
              ]}
            />
            <Input
              type="number"
              placeholder="Custom"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && applyCustom()}
              className={s['emulation__viewport-input']}
            />
            <Button size="sm" variant="subtle" disabled={!custom.trim()} onClick={applyCustom}>
              Set
            </Button>
          </div>
        </div>
        <div className={s['emulation__section']}>
          <span className={s['view-bar__dim-label']}>Location (geo + locale spoof)</span>
          <Select
            aria-label="Location"
            value={locationId ?? 'off'}
            onValueChange={(v) => onSetLocation(v === 'off' ? null : v)}
            options={[{ value: 'off', label: 'Off (real location)' }, ...LOCATIONS.map((l) => ({ value: l.id, label: l.label }))]}
          />
        </div>
      </div>
    </Popover>
  )
}

// ── Column visibility (table view) ───────────────────────────────────────────
function ColumnsControl({
  columns,
  onToggle,
  onReorder,
  onReset,
  onOverlayOpenChange,
}: {
  columns: { id: string; label: string; visible: boolean }[]
  onToggle: (id: string) => void
  onReorder: (order: string[]) => void
  onReset: () => void
  onOverlayOpenChange: (open: boolean) => void
}): JSX.Element {
  const [open, setOpen] = React.useState(false)
  const [order, setOrder] = React.useState<string[]>([])
  const dragOver = React.useRef<number | null>(null)

  React.useEffect(() => {
    if (open) setOrder(columns.map((c) => c.id))
  }, [open, columns])

  const setOpenAndNotify = (o: boolean): void => {
    setOpen(o)
    onOverlayOpenChange(o)
  }

  const byOrder = order.length ? order.map((id) => columns.find((c) => c.id === id)).filter(Boolean) as typeof columns : columns

  const onDragStart = (e: React.DragEvent, i: number): void => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(i))
  }
  const onDragOver = (e: React.DragEvent, i: number): void => {
    e.preventDefault()
    dragOver.current = i
  }
  const onDrop = (e: React.DragEvent, toIdx: number): void => {
    e.preventDefault()
    const fromIdx = Number(e.dataTransfer.getData('text/plain'))
    if (fromIdx === toIdx) return
    const next = [...order]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setOrder(next)
    onReorder(next)
  }

  return (
    <>
      <Button
        variant="default"
        size="sm"
        className={s['bar-button--dim']}
        iconRight={<ChevronDownIcon size={13} />}
        aria-label="Columns"
        onClick={() => setOpenAndNotify(true)}
      >
        Columns
      </Button>
      <Dialog open={open} onOpenChange={setOpenAndNotify}>
        <DialogContent
          title="Columns"
          width={360}
          footer={
            <>
              <Button variant="subtle" onClick={onReset}>Reset to defaults</Button>
              <Button variant="primary" onClick={() => setOpenAndNotify(false)}>Done</Button>
            </>
          }
        >
          <div className={s['columns']}>
            <div className={s['columns__hint']}>Drag <DragHandleIcon size={11} aria-hidden /> to reorder · click to show/hide</div>
            {byOrder.map((col, i) => (
              <div
                key={col.id}
                className={s['columns__row']}
                draggable
                onDragStart={(e) => onDragStart(e, i)}
                onDragOver={(e) => onDragOver(e, i)}
                onDrop={(e) => onDrop(e, i)}
                onClick={() => onToggle(col.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onToggle(col.id) }}
                aria-pressed={col.visible}
              >
                <span className={s['columns__drag-handle']} aria-hidden><DragHandleIcon size={14} /></span>
                <span className={cx(s['columns__check'], col.visible && s['columns__check--on'])} aria-hidden>
                  {col.visible ? <CheckIcon size={13} /> : null}
                </span>
                <span className={s['columns__label']}>{col.label}</span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// ── Grid sizing & scroll (▦ Fit ▾ menu) ──────────────────────────────────────
// Three modes; C×R is the per-screen window. Pages & Snap-scroll add a Direction
// toggle that also sets reading order, so axis and order can't contradict.
const SIZING_MODES: { value: GridSizingPref['mode']; icon: LucideIcon; label: string; hint: string }[] = [
  { value: 'fit', icon: FitModeIcon, label: 'Fit', hint: 'Everything on one screen — cells shrink to fit. No scrolling.' },
  { value: 'pages', icon: PagesModeIcon, label: 'Pages', hint: 'Whole cells only — flip a full screen at a time.' },
  { value: 'scroll', icon: ScrollModeIcon, label: 'Snap-scroll', hint: 'Whole cells only — scroll, snapping to complete rows or columns.' },
]

function DimStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (v: number) => void
}): JSX.Element {
  return (
    <div className={s['grid-sizing__step-row']}>
      <span className={s['view-bar__dim-label']}>{label}</span>
      <div className={s['grid-sizing__step-control']}>
        <button type="button" className={s['grid-sizing__step-button']} aria-label={`Decrease ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <MinusIcon size={13} />
        </button>
        <span className={s['grid-sizing__step-value']}>{value}</span>
        <button type="button" className={s['grid-sizing__step-button']} aria-label={`Increase ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <PlusIcon size={13} />
        </button>
      </div>
    </div>
  )
}

function GridSizingControl({
  sizing,
  onChange,
  onOverlayOpenChange,
  rows,
  cols,
  setGridSize,
  activeCells,
}: {
  sizing: GridSizingPref
  onChange: (next: GridSizingPref) => void
  onOverlayOpenChange: (open: boolean) => void
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
  activeCells: number
}): JSX.Element {
  const active = SIZING_MODES.find((m) => m.value === sizing.mode) ?? SIZING_MODES[0]
  const ActiveIcon = active.icon
  const [warn, setWarn] = React.useState('')
  // The grid can never be smaller than the active cells it holds — in any mode —
  // or cells would be lost. Close cells first to shrink below the current count.
  const trySetGrid = (r: number, c: number): void => {
    if (activeCells > 0 && r * c < activeCells) {
      setWarn(`The grid can't be smaller than the ${activeCells} active cells (${c}×${r} = ${c * r}). Close cells first to shrink further.`)
      return
    }
    setWarn('')
    setGridSize(r, c)
  }
  const pickMode = (mode: GridSizingPref['mode']): void => {
    setWarn('')
    onChange({ ...sizing, mode })
  }
  return (
    <Popover
      onOpenChange={(o) => { if (!o) setWarn(''); onOverlayOpenChange(o) }}
      trigger={
        <button className={cx(s['pill-button'], s['view-bar__control'], sizing.mode !== 'fit' && s['pill-button--active'])} style={noDrag} aria-label="Grid sizing and scroll">
          <ActiveIcon size={14} aria-hidden className={s['grid-sizing__mode-glyph']} />
          {active.label}
          <ChevronDownIcon size={14} />
        </button>
      }
    >
      <div className={s['grid-sizing__popover']}>
        <span className={s['view-bar__dim-label']}>Grid sizing &amp; scroll</span>
        {/* The cols × rows steppers are the only way to change the grid window. */}
        <div className={s['grid-sizing__steppers']}>
          <DimStepper label="Columns" value={cols} min={1} max={30} onChange={(c) => trySetGrid(rows, c)} />
          <DimStepper label="Rows" value={rows} min={1} max={20} onChange={(r) => trySetGrid(r, cols)} />
        </div>
        {warn && <div className={s['grid-sizing__warning']} role="alert">{warn}</div>}
        <div className={s['grid-sizing__modes']}>
          {SIZING_MODES.map((m) => {
            const ModeIcon = m.icon
            return (
              <button
                key={m.value}
                type="button"
                className={cx(s['grid-sizing__mode'], sizing.mode === m.value && s['grid-sizing__mode--active'])}
                aria-current={sizing.mode === m.value ? 'true' : undefined}
                onClick={() => pickMode(m.value)}
              >
                <span className={s['grid-sizing__mode-icon']} aria-hidden><ModeIcon size={16} /></span>
                <span className={s['grid-sizing__mode-text']}>
                  <span className={s['grid-sizing__mode-label']}>{m.label}</span>
                  <span className={s['grid-sizing__mode-hint']}>{m.hint}</span>
                </span>
                {sizing.mode === m.value && <CircleIcon size={8} fill="currentColor" aria-hidden className={s['grid-sizing__mode-dot']} />}
              </button>
            )
          })}
        </div>
        {sizing.mode !== 'fit' && (
          <div className={s['grid-sizing__dir-row']}>
            <span className={s['view-bar__dim-label']}>Scroll Direction</span>
            <div className={s['grid-sizing__dir-seg']} role="group" aria-label="Scroll Direction">
              <button
                type="button"
                className={cx(s['grid-sizing__dir-seg-button'], sizing.dir === 'vertical' && s['grid-sizing__dir-seg-button--on'])}
                aria-pressed={sizing.dir === 'vertical'}
                onClick={() => onChange({ ...sizing, dir: 'vertical' })}
              >
                <ArrowDownIcon size={13} aria-hidden /> Vertical
              </button>
              <button
                type="button"
                className={cx(s['grid-sizing__dir-seg-button'], sizing.dir === 'horizontal' && s['grid-sizing__dir-seg-button--on'])}
                aria-pressed={sizing.dir === 'horizontal'}
                onClick={() => onChange({ ...sizing, dir: 'horizontal' })}
              >
                <ArrowRightIcon size={13} aria-hidden /> Horizontal
              </button>
            </div>
          </div>
        )}
      </div>
    </Popover>
  )
}

// ── Status legend ────────────────────────────────────────────────────────────
function StatusLegend({ counts }: { counts: AppShellProps['statusCounts'] }): JSX.Element {
  // Keep the five canonical status tallies always visible (Live / Loading /
  // Idle / Dead / Crashed); the app-specific "Proxy fail" only appears when
  // non-zero, and "⏸ N parked" trails the row.
  const items = [
    { n: counts.live, label: 'Live', c: 'var(--status-live)', pulse: false, always: true },
    { n: counts.loading, label: 'Loading', c: 'var(--status-loading)', pulse: true, always: true },
    { n: counts.idle, label: 'Idle', c: 'var(--status-idle)', pulse: false, always: true },
    { n: counts.dead, label: 'Dead', c: 'var(--status-dead)', pulse: false, always: true },
    { n: counts.crashed, label: 'Crashed', c: 'var(--status-crashed)', pulse: false, always: true },
    { n: counts.proxyDead, label: 'Proxy fail', c: 'var(--status-dead)', pulse: false, always: false },
  ].filter((i) => i.always || i.n > 0)
  return (
    <div className={s['status-legend']} role="status" aria-live="polite">
      {items.map((i) => (
        <span key={i.label} className={s['status-legend__item']} title={`${i.n} ${i.label}`}>
          <Dot color={i.c} pulse={i.pulse} />
          <span className={s['status-legend__count']}>{i.n}</span>
          <span>{i.label}</span>
        </span>
      ))}
      {counts.parked > 0 && (
        <span className={cx(s['status-legend__item'], s['status-legend__item--parked'])} title={`${counts.parked} parked`}>
          <ParkIcon size={11} />
          <span className={s['status-legend__count']}>{counts.parked}</span>
          <span>parked</span>
        </span>
      )}
    </div>
  )
}

export function AppShell(props: AppShellProps): JSX.Element {
  const {
    rows,
    cols,
    setGridSize,
    gridSizing,
    onSetGridSizing,
    workspaceName,
    filterText,
    onFilterText,
    searchCells,
    onSearchSelect,
    searchCommitted,
    onCommitSearch,
    onClearSearch,
    tableFilter,
    onTableFilterChange,
    onOpenImport,
    onResetGrid,
    onActivateAllParked,
    onDeleteAllParked,
    activeCells,
    selectMode,
    onToggleSelectMode,
    viewMode,
    onViewModeChange,
    showProxyLabels,
    onToggleProxyLabels,
    chromeVisible,
    onToggleChrome,
    columnToggles,
    onToggleColumn,
    onReorderColumns,
    onResetTableColumns,
    anyMuted,
    onToggleMuteAll,
    mirrorEnabled,
    mirrorLeaderSlot,
    liveCount,
    onToggleMirror,
    onMirrorNav,
    emulationMode,
    onSetEmulationMode,
    viewportWidth,
    onSetViewportWidth,
    locationId,
    onSetLocation,
    isMaximized,
    isFullScreen,
    statusCounts,
    onOverlayOpenChange,
    onExportWorkspace,
    onExportResults,
    onCopyIps,
    openSettings,
    onNewSession,
  } = props

  const followers = Math.max(0, liveCount - 1)

  // Live search dropdown. Native cell views paint over the DOM, so we hide them
  // while the panel is open (as every other toolbar popover does) and reveal the
  // filtered grid when it closes. hideCells/showCells are ref-counted in main,
  // so onOverlayOpenChange must fire exactly once per open/close transition.
  const [searchOpen, setSearchOpen] = React.useState(false)
  const searchOpenRef = React.useRef(false)
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const setSearch = (open: boolean): void => {
    if (searchOpenRef.current === open) return
    searchOpenRef.current = open
    setSearchOpen(open)
    onOverlayOpenChange(open)
  }
  const tryExample = (q: string): void => {
    onFilterText(q)
    searchInputRef.current?.focus()
  }
  const clearSearch = (): void => {
    onClearSearch()
    searchInputRef.current?.focus()
  }
  const pickResult = (slot: number): void => {
    onSearchSelect(slot)
    setSearch(false)
    searchInputRef.current?.blur()
  }

  // Live results: every active cell whose query field matches, capped for the
  // dropdown list. M = searchable population, N = matches (drives "N of M cells"
  // and the committed `⌕ N of M` scope chip).
  const query = filterText.trim()
  const searchHits = React.useMemo(
    () =>
      query
        ? searchCells
            .map((row) => ({ row, field: matchField(row, query) }))
            .filter((h): h is { row: SearchCellRow; field: SearchMatchField } => h.field !== null)
        : [],
    [searchCells, query],
  )
  const matchCount = searchHits.length
  const totalCells = searchCells.length

  return (
    <div className={s['app-chrome']} style={{ ...drag, height: CHROME_HEIGHT }} data-testid="toolbar">
      {/* ── Toolbar (row 1) ── */}
      <div className={s['toolbar']} style={{ height: TOOLBAR_HEIGHT }}>
        {isMac && <MacTrafficLights />}

        {/* Brand + app menu (workspace / export / view toggles / help / quit) */}
        <Menu onOpenChange={onOverlayOpenChange}>
          <MenuTrigger asChild>
            <button className={s['toolbar__brand']} style={noDrag} aria-label="Workspace and application menu">
              <Dot color="var(--status-live)" />
              {workspaceName}
              <span className={s['toolbar__brand-caret']}>
                <ChevronDownIcon size={14} />
              </span>
            </button>
          </MenuTrigger>
          <MenuContent>
            <MenuLabel>Workspace</MenuLabel>
            <MenuItem onSelect={onNewSession}>New session</MenuItem>
            <MenuItem shortcut="Ctrl+S" onSelect={() => window.panoptly.session.save()}>
              Save
            </MenuItem>
            <MenuItem shortcut="Ctrl+Shift+S" onSelect={() => window.panoptly.session.saveAs()}>
              Save As…
            </MenuItem>
            <MenuItem shortcut="Ctrl+O" onSelect={() => window.panoptly.session.load()}>
              Open Workspace…
            </MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={onExportWorkspace}>Export Workspace…</MenuItem>
            <MenuItem onSelect={onExportResults}>Export Results…</MenuItem>
            <MenuItem shortcut="Ctrl+Shift+I" onSelect={onCopyIps}>
              Copy exit IPs
            </MenuItem>
            <MenuSeparator />
            <MenuLabel>View</MenuLabel>
            <MenuCheckboxItem checked={chromeVisible} onCheckedChange={onToggleChrome}>
              Cell address bars
            </MenuCheckboxItem>
            <MenuCheckboxItem checked={showProxyLabels} onCheckedChange={onToggleProxyLabels}>
              Proxy labels
            </MenuCheckboxItem>
            <MenuItem onSelect={() => window.panoptly.window.toggleFullScreen()}>Full screen</MenuItem>
            <MenuSeparator />
            <MenuItem onSelect={() => window.panoptly.openHelp()}>Help</MenuItem>
            <MenuItem danger onSelect={() => window.panoptly.window.close()}>
              Quit
            </MenuItem>
          </MenuContent>
        </Menu>

        {/* Launch — opens the Import sheet ("Launch from list"). The Launch
            button is a launch control, not a list manager (that lives in the
            Import overlay). */}
        <div className={s['toolbar__launch-group']} style={noDrag}>
          <Tooltip content="Launch cells from a list of URLs + proxies">
            <Button
              variant="primary"
              onClick={onOpenImport}
              data-testid="launch-button"
              aria-label="Launch from list"
            >
              Launch
            </Button>
          </Tooltip>
          <Menu onOpenChange={onOverlayOpenChange}>
            <MenuTrigger asChild>
              <IconButton variant="primary" aria-label="More launch actions" data-testid="launch-menu">
                <ChevronDownIcon size={13} />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="start">
              <MenuItem
                disabled={statusCounts.parked === 0}
                onSelect={onActivateAllParked}
              >
                Activate parked{statusCounts.parked > 0 ? ` (${statusCounts.parked})` : ''}
              </MenuItem>
              <MenuItem
                disabled={statusCounts.parked === 0}
                onSelect={onDeleteAllParked}
              >
                Delete parked{statusCounts.parked > 0 ? ` (${statusCounts.parked})` : ''}
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                danger
                disabled={activeCells === 0}
                data-testid="reset-grid"
                onSelect={onResetGrid}
              >
                Reset grid…
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>

        {/* Batch ops — icon-only direct toolbar children sharing the toolbar's 6px
            gap; each opts out of the window drag region with noDrag. Tooltips spell
            out that each one acts on every cell. */}
        <Tooltip content="Verify all cells — re-test every cell's proxy (exit IP, geo, latency, leak checks).">
          <IconButton aria-label="Verify all cells" style={noDrag} onClick={() => window.panoptly.verifyAll()}>
            <VerifyIcon size={16} />
          </IconButton>
        </Tooltip>
        {/* Reload all ⇄ cancel: while any cell is still loading (incl. a stalled
            one) it becomes an X that stops the remaining loads; the tooltip reports
            how many finished vs are still loading. */}
        <Tooltip
          content={
            statusCounts.loading > 0
              ? `Loading ${statusCounts.loading} cell${statusCounts.loading !== 1 ? 's' : ''} — ${statusCounts.live} done. Click to cancel the rest.`
              : 'Reload all cells — reload the current page in every live cell.'
          }
        >
          <IconButton
            aria-label={statusCounts.loading > 0 ? 'Cancel loading cells' : 'Reload all cells'}
            style={noDrag}
            onClick={() => (statusCounts.loading > 0 ? window.panoptly.stopAll() : window.panoptly.reloadAll('normal'))}
          >
            {statusCounts.loading > 0 ? <CloseIcon size={16} /> : <ReloadIcon size={16} />}
          </IconButton>
        </Tooltip>
        {/* Span trigger so the tooltip still shows when the button is disabled. */}
        <Tooltip content={liveCount === 0 ? 'No live cells to mute' : anyMuted ? 'Unmute all cells — restore audio in every live cell.' : 'Mute all cells — silence audio in every live cell.'}>
          <span style={noDrag} className={s['toolbar__mute-wrap']}>
            <IconButton
              active={anyMuted}
              disabled={liveCount === 0}
              onClick={onToggleMuteAll}
              aria-label={anyMuted ? 'Unmute all cells' : 'Mute all cells'}
            >
              {anyMuted ? <MuteIcon size={16} /> : <UnmuteIcon size={16} />}
            </IconButton>
          </span>
        </Tooltip>

        {/* Filter cells (hero, flex) + live search dropdown */}
        <div
          className={s['search']}
          style={noDrag}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSearch(false)
          }}
        >
          <span className={s['search__icon']}>
            <SearchIcon size={15} />
          </span>
          <input
            ref={searchInputRef}
            className={s['search__input']}
            style={query ? { fontFamily: 'var(--font-mono)' } : undefined}
            placeholder="Search cells…"
            aria-label="Search cells"
            value={filterText}
            onChange={(e) => onFilterText(e.target.value)}
            onFocus={() => setSearch(true)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClearSearch()
                setSearch(false)
                searchInputRef.current?.blur()
              } else if (e.key === 'Enter') {
                if (query) onCommitSearch()
                setSearch(false)
                searchInputRef.current?.blur()
              }
            }}
            spellCheck={false}
          />
          {filterText !== '' && (
            <button
              type="button"
              className={s['search__clear']}
              aria-label="Clear search"
              onMouseDown={(e) => {
                e.preventDefault()
                clearSearch()
              }}
            >
              <CloseIcon size={11} />
            </button>
          )}
          {searchOpen && (
            <div className={s['search__panel']}>
              {query === '' ? (
                <div className={s['search__tips']}>
                  <div className={s['search__group']}>
                    <div className={s['search__group-label']}>Search across</div>
                    <div className={s['search__chips']}>
                      {SEARCH_FIELDS.map((f) => (
                        <FilterChip key={f} muted>
                          {f}
                        </FilterChip>
                      ))}
                    </div>
                  </div>
                  <div className={s['search__group']}>
                    <div className={s['search__group-label']}>Try</div>
                    <div className={s['search__chips']}>
                      {SEARCH_EXAMPLES.map((q) => (
                        <FilterChip key={q} onClick={() => tryExample(q)}>
                          {q}
                        </FilterChip>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className={s['search__summary']}>
                    <span className={s['search__count']}>
                      {matchCount} of {totalCells} cells
                    </span>
                    <span className={s['search__spacer']} />
                    <span className={s['search__query']}>&quot;{query}&quot;</span>
                  </div>
                  {matchCount > 0 ? (
                    <div className={s['search__results']}>
                      {searchHits.slice(0, SEARCH_RESULT_CAP).map(({ row, field }) => (
                        <SearchResultRow
                          key={row.slot}
                          row={row}
                          query={query}
                          field={field}
                          onPick={() => pickResult(row.slot)}
                        />
                      ))}
                      {matchCount > SEARCH_RESULT_CAP && (
                        <div className={s['search__more']}>+ {matchCount - SEARCH_RESULT_CAP} more matches</div>
                      )}
                    </div>
                  ) : (
                    <div className={s['search__empty']}>
                      <span className={s['search__empty-icon']}>
                        <SearchIcon size={18} />
                      </span>
                      <span className={s['search__empty-title']}>No cells match</span>
                      <span className={s['search__empty-hint']}>
                        Try a label, status, country code, IP, proxy host, URL, or page title.
                      </span>
                      <button
                        type="button"
                        className={s['search__clear-link']}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          clearSearch()
                        }}
                      >
                        Clear search
                      </button>
                    </div>
                  )}
                </>
              )}
              <div className={s['search__footer']}>
                <KeyHint keys="↵">filter grid</KeyHint>
                <KeyHint keys="esc">clear</KeyHint>
              </div>
            </div>
          )}
        </div>

        {/* Emulation */}
        <EmulationControl
          emulationMode={emulationMode}
          onSetEmulationMode={onSetEmulationMode}
          viewportWidth={viewportWidth}
          onSetViewportWidth={onSetViewportWidth}
          locationId={locationId}
          onSetLocation={onSetLocation}
          onOverlayOpenChange={onOverlayOpenChange}
        />

        {/* Mirror */}
        <div style={noDrag} className={s['toolbar__mirror-group']}>
          <Tooltip
            content={
              mirrorEnabled
                ? `Mirror on, leader: cell ${mirrorLeaderSlot !== null ? mirrorLeaderSlot + 1 : '—'}. Click to exit.`
                : liveCount < 2
                  ? 'Mirror mode needs at least 2 live cells'
                  : 'Mirror mode: one cursor drives every cell'
            }
          >
            <button
              className={cx(s['pill-button'], mirrorEnabled && s['pill-button--mirror-active'])}
              disabled={!mirrorEnabled && liveCount < 2}
              onClick={onToggleMirror}
              aria-label="Mirror mode"
            >
              <PointerIcon size={14} />
              Mirror{mirrorEnabled ? ` · ${followers}` : ''}
            </button>
          </Tooltip>
          {mirrorEnabled && (
            <>
              <IconButton aria-label="Mirror back to all cells" onClick={() => onMirrorNav('back')}>
                <ArrowLeftIcon size={16} />
              </IconButton>
              <IconButton aria-label="Mirror forward to all cells" onClick={() => onMirrorNav('forward')}>
                <ArrowRightIcon size={16} />
              </IconButton>
            </>
          )}
        </div>

        {/* Settings (theme lives inside Settings → Appearance) */}
        <Tooltip content="Settings (Ctrl+,)">
          <IconButton aria-label="Settings" onClick={openSettings} style={noDrag}>
            <SettingsIcon size={17} />
          </IconButton>
        </Tooltip>

        {/* Full screen — an app action styled like the other toolbar buttons, not
            part of the window-control cluster. On macOS the green traffic light
            already toggles full screen, so this is non-Mac only. */}
        {!isMac && (
          <Tooltip content={isFullScreen ? 'Exit full screen' : 'Full screen'}>
            <IconButton
              aria-label={isFullScreen ? 'Exit full screen' : 'Full screen'}
              onClick={() => w().toggleFullScreen()}
              style={noDrag}
            >
              {isFullScreen ? <ExitFullscreenIcon size={16} /> : <FullscreenIcon size={16} />}
            </IconButton>
          </Tooltip>
        )}

        {!isMac && <WindowsControls isMaximized={isMaximized} />}
      </div>

      {/* ── View bar (row 2) ── */}
      <div className={s['view-bar']} style={{ ...noDrag, height: VIEWBAR_HEIGHT }}>
        <SegmentedControl
          aria-label="View"
          value={viewMode}
          onValueChange={(v) => v !== viewMode && onViewModeChange(v as ViewMode)}
          options={[
            { value: 'grid', label: 'Grid', testid: 'grid-toggle' },
            { value: 'split', label: 'Split', testid: 'split-toggle' },
            { value: 'table', label: 'Table', testid: 'advanced-toggle' },
          ]}
        />
        {/* Context-aware: in Table view you're looking at results data, so Export
            exports the results; elsewhere it exports the workspace config (the
            toolbar menu still offers both explicitly). */}
        <Tooltip content={viewMode === 'table' ? 'Export results (table data)' : 'Export workspace (proxies, URLs, emulation)'}>
          <Button
            variant="default"
            size="sm"
            className={s['bar-button--dim']}
            iconLeft={<DownloadIcon size={14} />}
            onClick={viewMode === 'table' ? onExportResults : onExportWorkspace}
          >
            Export…
          </Button>
        </Tooltip>

        {/* Grid-size presets only make sense where a grid is visible, so they're
            hidden in Table view. */}
        {viewMode !== 'table' && (
          <>
            <div className={s['view-bar__divider']} />
            <GridSizingControl
              sizing={gridSizing}
              onChange={onSetGridSizing}
              onOverlayOpenChange={onOverlayOpenChange}
              rows={rows}
              cols={cols}
              setGridSize={setGridSize}
              activeCells={activeCells}
            />
          </>
        )}

        <div className={s['view-bar__divider']} />
        <FilterControl
          filter={tableFilter}
          onChange={onTableFilterChange}
          onOverlayOpenChange={onOverlayOpenChange}
        />

        {/* Committed live-search filter (Enter): a `⌕ N of M` scope chip the
            user can dismiss to clear the grid filter. */}
        {searchCommitted && query !== '' && (
          <span className={s['scope-chip']} title={`Search "${query}" — ${matchCount} of ${totalCells} cells`}>
            <SearchIcon size={12} />
            <span className={s['scope-chip__count']}>
              {matchCount} of {totalCells}
            </span>
            <button
              type="button"
              className={s['scope-chip__clear']}
              aria-label="Clear search filter"
              onClick={onClearSearch}
            >
              <CloseIcon size={11} />
            </button>
          </span>
        )}

        {/* Column visibility applies wherever the table pane shows (Split + Table). */}
        {viewMode !== 'grid' && (
          <>
            <div className={s['view-bar__divider']} />
            <ColumnsControl
              columns={columnToggles}
              onToggle={onToggleColumn}
              onReorder={onReorderColumns}
              onReset={onResetTableColumns}
              onOverlayOpenChange={onOverlayOpenChange}
            />
          </>
        )}

        {/* Select mode is available in every view: it toggles checkbox overlays
            on grid tiles and swaps the table's leading number column for a
            checkbox. */}
        <div className={s['view-bar__divider']} />
        <Tooltip content="Select cells for bulk actions">
          <Button
            variant={selectMode ? 'primary' : 'subtle'}
            size="sm"
            iconLeft={<SelectModeIcon size={14} />}
            onClick={onToggleSelectMode}
            aria-pressed={selectMode}
          >
            Select
          </Button>
        </Tooltip>

        <div className={s['view-bar__spacer']} />

        {/* CPU/RAM live only in the footer status bar, not the top bar. */}

        <StatusLegend counts={statusCounts} />

        {/* The user guide now opens from the bottom of Settings (and F1 / the
            app menu), so it's no longer a view-bar button. */}
        <StatusLegendDialog />
      </div>
    </div>
  )
}
