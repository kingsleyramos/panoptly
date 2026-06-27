import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, MuteIcon, ParkIcon, ReloadIcon, SoloIcon, UnmuteIcon, VerifyIcon } from '../ui/icons'
import { Button, IconButton, ProgressMeter, cx } from '../ui'
import { STATUS_VAR } from '../lib/cellStatus'
import { normalizeUrl } from '../lib/launchPlan'
import { type TableFilter, filterCount } from './filter'
import type {
  GridStatePayload,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
} from '../../../shared/types'
import './tableview.css'

type CellInfoT = GridStatePayload['cells'][number]
type SortCol = 'num' | 'browser' | 'url' | 'proxy' | 'latency'

export interface TableViewProps {
  totalSlots: number
  cells: CellInfoT[]
  navStates: Map<number, CellNavStatePayload>
  proxyVerified: Map<number, CellProxyVerifiedPayload>
  cellStats: Map<number, { ramMb: number; cpuPercent: number }>
  filterText: string
  filter: TableFilter
  onClearFilter: () => void
  hoveredSlot: number | null
  onHoverSlot: (s: number | null) => void
  soloedSlot: number | null
  onSelectCell: (slot: number) => void
  /** Select mode (shared with the grid via the view-bar Select button). When on,
   *  the leading column shows a checkbox in place of the row number. */
  selectMode: boolean
  /** Lifted selection set (shared with the grid's selectedSlots for cross-view sync). */
  selectedSlots?: Set<number>
  /** Toggle a single slot in the lifted selection (add if absent, remove if present). */
  onToggleSlot?: (i: number) => void
  /** Replace the entire lifted selection set (used for select-all / deselect-all). */
  onSetSlots?: (slots: Set<number>) => void
  /** Persisted per-column widths (px), keyed by column id. Overrides defaults. */
  columnWidths?: Record<string, number>
  /** Persist a dragged column width (App merges it into the table-column prefs). */
  onColumnWidth?: (id: string, width: number) => void
  /** Add a new empty placeholder cell (mirrors the grid's lead-pad + affordance). */
  onAddCell?: () => void
  /** Activate (remount) a parked cell from its table row. */
  onActivateParked?: (slot: number, partition?: string) => void
  /** Delete a parked cell's saved session from its table row. */
  onDeleteParked?: (partition?: string) => void
  /** Columns to hide (by id). Defaults to defaultHidden cols. */
  hiddenCols?: string[]
  /** Custom column order (by id). Applies within the reorderable group between num and actions. */
  colOrder?: string[]
}

/** Ordered table columns: stable id + default width (px). `url` is the flexible
 *  column (no width) that absorbs slack. `pinned` marks the `#` anchor: it always
 *  leads, is sticky-left, and is NOT reorderable or hideable (kept out of the
 *  Columns modal). Every other column — Actions included — is reorderable and
 *  hideable. The Select-checkbox column is a separate, mode-driven sticky column
 *  (added only in Select mode), not listed here. */
export interface TableColDef { id: string; label: string; w?: number; resizable?: boolean; pinned?: boolean; defaultHidden?: boolean }
export const TABLE_COL_DEFS: TableColDef[] = [
  { id: 'num', label: '#', w: 44, pinned: true },
  { id: 'status', label: 'Status', w: 82, resizable: true },
  { id: 'result', label: 'Result', w: 64, resizable: true },
  { id: 'label', label: 'Label', w: 110, resizable: true },
  { id: 'proxy', label: 'Proxy', w: 140, resizable: true },
  { id: 'type', label: 'Type', w: 60, resizable: true },
  { id: 'ip', label: 'Exit IP', w: 106, resizable: true },
  { id: 'geo', label: 'Geo', w: 50, resizable: true },
  { id: 'city', label: 'City', w: 110, resizable: true },
  { id: 'latency', label: 'Latency', w: 72, resizable: true },
  { id: 'pstatus', label: 'Proxy status', w: 92, resizable: true },
  { id: 'url', label: 'URL', w: 220, resizable: true },
  { id: 'ram', label: 'RAM', w: 74, resizable: true, defaultHidden: true },
  { id: 'cpu', label: 'CPU', w: 74, resizable: true, defaultHidden: true },
  { id: 'actions', label: 'Actions', w: 165 },
]
const TABLE_COLS: { id: string; w?: number; resizable?: boolean }[] = TABLE_COL_DEFS
const COL_MIN_W = 40
/** The Select-checkbox column (Select mode only): a sticky-left anchor, not a
 *  member of TABLE_COL_DEFS (never reorderable / hideable). */
const SELECT_COL: TableColDef = { id: 'select', label: '', w: 40, pinned: true }
const SELECT_W = 40

interface Row {
  /** Stable slot index — the cell's identity (nav/verify/data are keyed by it). */
  i: number
  /** 1-based display POSITION in the packed grid order (the spreadsheet-style row
   *  number). Unlike the slot index it has no gaps: closing a cell renumbers the
   *  rest, so position N is always the Nth cell. Drives the # column + the default
   *  label, never the data. */
  pos: number
  live: boolean
  /** Parked (suspended) cell — holds its slot, shown with a "parked" status and
   *  its last-known info (no live browser to edit / act on). */
  parked: boolean
  /** Parked cell's session partition — the row's Activate / Delete target. */
  partition?: string
  status: CellInfoT['status']
  statusLabel: string
  /** Main-frame HTTP status of the live page, or null (loading / not live). */
  httpStatus: number | null
  url: string
  host: string
  proxyText: string
  proxyType: string
  hasProxy: boolean
  muted: boolean
  ip: string
  geo: string
  cc: string
  city: string
  latencyMs: number | null
  pstatus: 'verified' | 'down' | 'checking' | 'none' | 'unknown'
  label: string
  ram: number | null
  cpu: number | null
}

const PSTATUS: Record<Row['pstatus'], { label: string; color: string }> = {
  verified: { label: 'VERIFIED', color: 'var(--status-live)' },
  down: { label: 'DOWN', color: 'var(--status-dead)' },
  checking: { label: 'CHECKING', color: 'var(--status-loading)' },
  none: { label: 'DIRECT', color: 'var(--faint)' },
  // A parked proxied cell we never verified — last status is simply unknown.
  unknown: { label: '—', color: 'var(--faint)' },
}

/** Request-result badge colour: 2xx reads as healthy (green), everything else
 *  (3xx redirects, 4xx/5xx) as a caution amber — matching the design mock. */
function resultColor(code: number): string {
  return code >= 200 && code < 300 ? 'var(--status-live)' : 'var(--status-loading)'
}

function host(url: string): string {
  try {
    return new URL(url).hostname || url
  } catch {
    return url
  }
}

function copy(text: string): void {
  if (text) void navigator.clipboard.writeText(text).catch(() => {})
}

/**
 * An inline-editable table cell: shows `children` until clicked, then swaps to
 * an input. Enter / blur commits (only when changed), Esc cancels. Click is
 * stopped so editing never doubles as a row-select.
 */
function EditableCell({
  editValue,
  placeholder,
  ariaLabel,
  title,
  onCommit,
  children,
}: {
  editValue: string
  placeholder?: string
  ariaLabel: string
  title?: string
  onCommit: (v: string) => void
  children: React.ReactNode
}): JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(editValue)
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])
  const commit = (): void => {
    setEditing(false)
    const v = draft.trim()
    if (v !== editValue.trim()) onCommit(v)
  }
  if (editing) {
    return (
      <input
        ref={inputRef}
        className="table-view__edit-input"
        value={draft}
        placeholder={placeholder}
        aria-label={ariaLabel}
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation()
          if (e.key === 'Enter') commit()
          else if (e.key === 'Escape') {
            setDraft(editValue)
            setEditing(false)
          }
        }}
        onBlur={commit}
      />
    )
  }
  return (
    <button
      type="button"
      className="table-view__edit-cell"
      title={title}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation()
        setDraft(editValue)
        setEditing(true)
      }}
    >
      {children}
    </button>
  )
}

export function TableView(props: TableViewProps): JSX.Element {
  const { cells, navStates, proxyVerified, cellStats, filterText, filter, onClearFilter, columnWidths, onColumnWidth, onAddCell, hiddenCols, colOrder } = props
  // Build the effective ordered+visible column list. The pinned `#` anchor always
  // leads (sticky-left, never reordered/hidden); in Select mode a sticky Select
  // column precedes it. Everything else is reorderable (colOrder, missing ids
  // appended in def order) and hideable.
  const visibleCols = useMemo(() => {
    const hidden = new Set(hiddenCols ?? TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id))
    const reorderable = TABLE_COL_DEFS.filter((c) => !c.pinned)
    const ordered = colOrder && colOrder.length
      ? [...colOrder.map((id) => reorderable.find((c) => c.id === id)).filter(Boolean) as TableColDef[],
         ...reorderable.filter((c) => !colOrder.includes(c.id))]
      : reorderable
    const num = TABLE_COL_DEFS.find((c) => c.id === 'num')!
    const lead = props.selectMode ? [SELECT_COL, num] : [num]
    return [...lead, ...ordered.filter((c) => !hidden.has(c.id))]
  }, [hiddenCols, colOrder, props.selectMode])
  const [sortCol, setSortCol] = useState<SortCol>('num')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  // Selection is controlled externally when selectedSlots/onToggleSlot props are
  // provided (split view: synced with the grid). Falls back to internal state for
  // table-only view where callers don't wire the lifted props.
  const [internalSelected, setInternalSelected] = useState<Set<number>>(new Set())
  useEffect(() => {
    if (!props.selectMode) setInternalSelected(new Set())
  }, [props.selectMode])
  const controlled = props.selectedSlots !== undefined
  const selected = controlled ? props.selectedSlots! : internalSelected
  const toggleOne = (i: number): void => {
    if (controlled) {
      props.onToggleSlot?.(i)
    } else {
      setInternalSelected((prev) => {
        const next = new Set(prev)
        if (next.has(i)) next.delete(i); else next.add(i)
        return next
      })
    }
  }
  const c = window.panoptly.cell

  // Resizable columns: effective width = persisted override ?? default. Dragging a
  // header's right-edge handle updates the width live; the flexible URL column
  // absorbs the slack (table-layout: fixed), and the App debounce persists it.
  const colWidths = columnWidths ?? {}
  const colWidth = (col: { id: string; w?: number }): number | undefined => colWidths[col.id] ?? col.w
  const colDragRef = useRef<{ id: string; startX: number; startW: number } | null>(null)
  const startColResize = (col: { id: string; w?: number }, e: React.MouseEvent): void => {
    e.preventDefault()
    e.stopPropagation()
    colDragRef.current = { id: col.id, startX: e.clientX, startW: colWidth(col) ?? COL_MIN_W }
    const onMove = (ev: MouseEvent): void => {
      if (!colDragRef.current || !onColumnWidth) return
      const w = Math.max(COL_MIN_W, colDragRef.current.startW + (ev.clientX - colDragRef.current.startX))
      onColumnWidth(colDragRef.current.id, Math.round(w))
    }
    const onUp = (): void => {
      colDragRef.current = null
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }
  const resizer = (id: string): JSX.Element | null => {
    const col = TABLE_COLS.find((co) => co.id === id)
    if (!onColumnWidth || !col?.resizable) return null
    return (
      <span
        className="table-view__col-resize"
        aria-hidden
        onMouseDown={(e) => startColResize(col, e)}
        onClick={(e) => e.stopPropagation()}
      />
    )
  }

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = []
    for (const cell of cells) {
      const i = cell.slotIndex
      const nav = navStates.get(i)
      // Live cells report their URL via nav-state; a parked/placeholder cell keeps
      // its last/configured URL on the grid-state cell itself.
      const url = nav?.url ?? cell.url ?? ''
      const proxy = cell.proxy
      const hasProxy = !!proxy?.raw
      const status = cell.status
      const live = cell.state === 'live'
      const parked = cell.state === 'parked'
      // Parked cells always list (with their last-known info); other states list
      // once they carry a browser / proxy / URL (an empty pad never lists).
      const active =
        live ||
        parked ||
        cell.state === 'placeholder' ||
        (status != null && status !== 'idle') ||
        hasProxy ||
        !!url
      if (!active) continue
      const pv = proxyVerified.get(i)
      const pstatus: Row['pstatus'] = !hasProxy
        ? 'none'
        : pv?.dead
          ? 'down'
          : pv
            ? 'verified'
            : parked
              ? 'unknown'
              : 'checking'
      const stat = cellStats.get(i)
      out.push({
        i,
        // Position = rank in the packed display order; `cells` arrives packed
        // (gaps removed), so it's just the count of active rows so far + 1.
        pos: out.length + 1,
        live,
        parked,
        partition: cell.partition,
        status,
        // 'dead'/'error' both mean a failed navigation — label them "error"
        // (never "dead") to match the cell chrome.
        statusLabel: parked
          ? 'parked'
          : status === 'dead' || status === 'error'
            ? 'error'
            : (status ?? 'idle'),
        // Result = the REAL last-navigation outcome. A failed load must not show a
        // stale 200: use the load error when present — its code IS the HTTP status
        // for a 4xx/5xx (show it), but a net-level failure (negative Chromium code,
        // e.g. DNS) has no HTTP response, so show a dash. Otherwise the nav status.
        httpStatus: !live
          ? null
          : cell.loadError
            ? cell.loadError.code >= 100 && cell.loadError.code < 600
              ? cell.loadError.code
              : null
            : (nav?.httpStatus ?? null),
        url,
        host: url ? host(url) : '',
        proxyText: hasProxy ? `${proxy?.host ?? ''}${proxy?.port ? ':' + proxy.port : ''}` : '',
        proxyType: hasProxy ? (proxy?.scheme ?? 'http') : '—',
        hasProxy,
        muted: cell.muted ?? false,
        ip: pv && !pv.dead ? (pv.ip ?? '') : '',
        geo: pv && !pv.dead ? (pv.geo ?? '') : '',
        cc: pv && !pv.dead ? (pv.countryCode ?? '') : '',
        city: pv && !pv.dead ? (pv.city ?? '') : '',
        latencyMs: pv && !pv.dead && pv.latencyMs != null ? pv.latencyMs : null,
        pstatus,
        // Prefer the grid-state display label (folds in inline renames via
        // labelBySlot) over the raw proxy label, so a renamed / parked cell shows
        // its actual name.
        label: cell.label ?? proxy?.label ?? '',
        ram: stat ? stat.ramMb : null,
        cpu: stat ? stat.cpuPercent : null,
      })
    }
    return out
  }, [cells, navStates, proxyVerified, cellStats])

  const filtered = useMemo<Row[]>(() => {
    const q = filterText.trim().toLowerCase()
    const has = (hay: string, needle: string): boolean =>
      !needle.trim() || hay.toLowerCase().includes(needle.trim().toLowerCase())
    const base = rows.filter((r) => {
      if (q && ![r.url, r.proxyText, r.ip, r.geo, r.cc, r.label, r.statusLabel].join(' ').toLowerCase().includes(q)) return false
      if (filter.status.length && !filter.status.includes(r.statusLabel)) return false
      const geoOk = has(r.geo, filter.geo) || has(r.cc, filter.geo)
      return geoOk && has(r.ip, filter.ip) && has(r.url, filter.url) && has(r.proxyText, filter.proxyHost)
    })
    const dir = sortDir === 'asc' ? 1 : -1
    const key = (r: Row): string | number =>
      sortCol === 'num'
        ? r.pos
        : sortCol === 'url'
          ? r.host
          : sortCol === 'proxy'
            ? r.proxyText
            : sortCol === 'latency'
              ? (r.latencyMs ?? Number.POSITIVE_INFINITY)
              : r.statusLabel
    return [...base].sort((a, b) => {
      const ka = key(a)
      const kb = key(b)
      return (ka < kb ? -1 : ka > kb ? 1 : 0) * dir
    })
  }, [rows, filterText, filter, sortCol, sortDir])

  const toggleSort = (col: SortCol): void => {
    if (col === sortCol) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortCol(col)
      setSortDir('asc')
    }
  }

  const filteredSlots = filtered.map((r) => r.i)
  const selCount = filteredSlots.filter((i) => selected.has(i)).length
  const allSelected = filteredSlots.length > 0 && selCount === filteredSlots.length
  const toggleAll = (): void => {
    if (controlled) {
      props.onSetSlots?.(allSelected ? new Set() : new Set(filteredSlots))
    } else {
      setInternalSelected(allSelected ? new Set() : new Set(filteredSlots))
    }
  }
  const clearSelection = (): void => {
    if (controlled) { props.onSetSlots?.(new Set()) } else { setInternalSelected(new Set()) }
  }

  const filterActive = filterText.trim() !== '' || filterCount(filter) > 0
  // Filter-scoped bulk: only the rows matching the active filter (when no rows are
  // explicitly checked). Explicit selection is hoisted to the bottom BulkActionBar
  // (controlled mode) or handled inline below (uncontrolled / table-only mode).
  const filterTargets = filterActive ? filteredSlots : []
  const uncontrolledSelected = !controlled && selCount > 0
  const bulkTargets = uncontrolledSelected ? filteredSlots.filter((i) => selected.has(i)) : filterTargets
  const bulk = (fn: (slot: number) => void): void => {
    bulkTargets.forEach(fn)
    if (uncontrolledSelected) clearSelection()
  }

  const Arrow = ({ col }: { col: SortCol }): JSX.Element | null =>
    col === sortCol ? (
      <span className="table-view__sort-arrow">{sortDir === 'asc' ? <ArrowUpIcon size={11} /> : <ArrowDownIcon size={11} />}</span>
    ) : null

  return (
    <div className="table-view" data-testid="table-view">
      {/* Bulk-action bar — only in uncontrolled (table-only) mode. In controlled
          mode (the app always lifts selectedSlots) the single bottom
          BulkActionBar is the unified bulk bar for both grid and table, so this
          inline bar is suppressed to avoid a second, duplicate bar. */}
      {!controlled && bulkTargets.length > 0 && (
        <div className="table-view__bulk-bar" data-testid="bulk-bar">
          <span className="table-view__bulk-count">
            {bulkTargets.length} {uncontrolledSelected ? 'selected' : 'filtered'}
          </span>
          <Button size="sm" variant="subtle" iconLeft={<VerifyIcon size={14} />} onClick={() => bulk((i) => void c.verify(i))}>
            Verify
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<ReloadIcon size={14} />} onClick={() => bulk((i) => void c.reload(i, 'normal'))}>
            Reload
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<MuteIcon size={14} />} onClick={() => bulk((i) => void c.setMuted(i, true))}>
            Mute
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<CloseIcon size={14} />} onClick={() => bulk((i) => void c.close(i))}>
            Close
          </Button>
          {uncontrolledSelected && (
            <button className={cx('table-view__ip-btn', 'table-view__clear')} onClick={clearSelection}>
              Clear
            </button>
          )}
        </div>
      )}

      {/* The table always renders — header + the "+ Add cell" ghost row — even with
          no active cells (the body is just empty). A filter that matches nothing shows
          a "no matches" row instead of the add row. */}
      <div className="table-view__scroll">
          <table className="table-view__table">
            <colgroup>
              {visibleCols.map((col) => (
                <col key={col.id} style={{ width: colWidth(col) }} />
              ))}
            </colgroup>
            <thead className="table-view__thead">
              <tr>
                {visibleCols.map((col) => {
                  switch (col.id) {
                    case 'select': return (
                      <th key="select" className={cx('table-view__sticky', 'table-view__select-col')} style={{ left: 0 }}>
                        <input className="table-view__check" type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
                      </th>
                    )
                    case 'num': return (
                      <th key="num" className={cx('table-view__sortable', 'table-view__sticky', 'table-view__sticky--edge')} style={{ left: props.selectMode ? SELECT_W : 0 }} onClick={() => toggleSort('num')}>#<Arrow col="num" /></th>
                    )
                    case 'status': return <th key="status" className="table-view__sortable" onClick={() => toggleSort('browser')}>Status<Arrow col="browser" />{resizer('status')}</th>
                    case 'result': return <th key="result">Result{resizer('result')}</th>
                    case 'label': return <th key="label">Label{resizer('label')}</th>
                    case 'proxy': return <th key="proxy" className="table-view__sortable" onClick={() => toggleSort('proxy')}>Proxy<Arrow col="proxy" />{resizer('proxy')}</th>
                    case 'type': return <th key="type">Type{resizer('type')}</th>
                    case 'ip': return <th key="ip">Exit IP{resizer('ip')}</th>
                    case 'geo': return <th key="geo">Geo{resizer('geo')}</th>
                    case 'city': return <th key="city">City{resizer('city')}</th>
                    case 'latency': return <th key="latency" className="table-view__sortable" onClick={() => toggleSort('latency')}>Latency<Arrow col="latency" />{resizer('latency')}</th>
                    case 'pstatus': return <th key="pstatus">Proxy status{resizer('pstatus')}</th>
                    case 'url': return <th key="url" className="table-view__sortable" onClick={() => toggleSort('url')}>URL<Arrow col="url" />{resizer('url')}</th>
                    case 'ram': return <th key="ram">RAM{resizer('ram')}</th>
                    case 'cpu': return <th key="cpu">CPU{resizer('cpu')}</th>
                    case 'actions': return <th key="actions">Actions</th>
                    default: return null
                  }
                })}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const ps = PSTATUS[r.pstatus]
                // The status line is a 3px inset shadow on the row's LEFTMOST sticky
                // cell (the Select checkbox in select mode, else the # cell), so it
                // always sits flush at the row's left edge — never sandwiched
                // between the checkbox and the number.
                const statusColor = r.live ? STATUS_VAR[r.status ?? 'idle'] : 'transparent'
                const statusLine = `inset 3px 0 0 0 ${statusColor}`
                const edgeDivider = 'inset -1px 0 0 0 var(--border)'
                return (
                  <tr
                    key={r.i}
                    className={cx('table-view__tr', selected.has(r.i) && 'table-view__tr--selected', props.hoveredSlot === r.i && 'table-view__tr--hovered')}
                    onMouseEnter={() => props.onHoverSlot(r.i)}
                    onMouseLeave={() => props.onHoverSlot(null)}
                    // In select mode a click anywhere on the row toggles its
                    // selection (matching the grid, and keeping table↔grid in
                    // sync via the lifted selectedSlots); otherwise it focuses
                    // the cell for the inspector.
                    onClick={() => props.selectMode ? toggleOne(r.i) : props.onSelectCell(r.i)}
                  >
                    {visibleCols.map((col) => {
                      switch (col.id) {
                        case 'select': return (
                          // Leftmost sticky cell in select mode → it carries the status line.
                          <td key="select" className={cx('table-view__td', 'table-view__sticky', 'table-view__select-col')} style={{ left: 0, boxShadow: statusLine }} onClick={(e) => e.stopPropagation()}>
                            <input className="table-view__check" type="checkbox" checked={selected.has(r.i)} onChange={() => toggleOne(r.i)} aria-label={`Select cell ${r.pos}`} />
                          </td>
                        )
                        case 'num': return (
                          <td key="num" className={cx('table-view__td', 'table-view__number', 'table-view__sticky')}
                            // Status line + edge divider are inset SHADOWS, not borders: a
                            // border-left detaches from a sticky cell under border-collapse
                            // (it scrolls away with the table grid). The status line only sits
                            // here when # is the leftmost cell (no Select column); the right
                            // edge divider is always present (# is the rightmost sticky col).
                            style={{
                              left: props.selectMode ? SELECT_W : 0,
                              boxShadow: props.selectMode ? edgeDivider : `${statusLine}, ${edgeDivider}`,
                            }}
                          >
                            {r.pos}
                          </td>
                        )
                        case 'status': return (
                          <td key="status" className="table-view__td">
                            <span className="table-view__status-cell">
                              {r.parked
                                ? <ParkIcon size={12} aria-hidden />
                                : <span className="table-view__dot" style={{ background: STATUS_VAR[r.status ?? 'idle'] }} />}
                              {r.statusLabel}
                            </span>
                          </td>
                        )
                        case 'result': return (
                          <td key="result" className="table-view__td">
                            {r.httpStatus != null
                              ? <span className="table-view__result-badge" style={{ color: resultColor(r.httpStatus) }}>{r.httpStatus}</span>
                              : '—'}
                          </td>
                        )
                        case 'label': return (
                          <td key="label" className="table-view__td" title={r.label || r.host}>
                            {r.parked
                              ? <span className="table-view__static-cell">{r.label || String(r.pos).padStart(2, '0')}</span>
                              : <EditableCell editValue={r.label} placeholder={String(r.pos).padStart(2, '0')}
                                  ariaLabel={`Label for cell ${r.pos}`} onCommit={(v) => void c.setLabel(r.i, v)}>
                                  {r.label || String(r.pos).padStart(2, '0')}
                                </EditableCell>}
                          </td>
                        )
                        case 'proxy': return (
                          <td key="proxy" className={cx('table-view__td', 'table-view__td--mono')} title={r.proxyText}>
                            {r.parked
                              ? <span className="table-view__static-cell">{r.proxyText || '—'}</span>
                              : <EditableCell editValue={r.proxyText} placeholder="host:port:user:pass"
                                  ariaLabel={`Proxy for cell ${r.pos}`}
                                  onCommit={(v) => void c.launch(r.i, v, r.url || 'about:blank', false)}>
                                  {r.proxyText || '—'}
                                </EditableCell>}
                          </td>
                        )
                        case 'type': return <td key="type" className={cx('table-view__td', 'table-view__td--mono')}>{r.proxyType === '—' ? '—' : r.proxyType.toUpperCase()}</td>
                        case 'ip': return (
                          <td key="ip" className={cx('table-view__td', 'table-view__td--mono')}>
                            {r.ip
                              ? <button className="table-view__ip-btn" title="Copy" onClick={(e) => { e.stopPropagation(); copy(r.ip) }}>{r.ip}</button>
                              : '—'}
                          </td>
                        )
                        case 'geo': return <td key="geo" className="table-view__td" title={r.geo}>{r.cc ? <span className="table-view__geo-country-code">{r.cc}</span> : '—'}</td>
                        case 'city': return (
                          <td key="city" className="table-view__td" title={r.geo}>
                            {r.city ? <span className="table-view__geo-city">{r.city}</span> : !r.cc && r.geo ? r.geo : '—'}
                          </td>
                        )
                        case 'latency': return <td key="latency" className={cx('table-view__td', 'table-view__td--mono')}>{r.latencyMs != null ? `${r.latencyMs}ms` : '—'}</td>
                        case 'pstatus': return (
                          <td key="pstatus" className="table-view__td">
                            <span className="table-view__pill" style={{ color: ps.color, background: `color-mix(in srgb, ${ps.color} 16%, transparent)` }}>{ps.label}</span>
                          </td>
                        )
                        case 'url': return (
                          <td key="url" className={cx('table-view__td', 'table-view__td--mono')} title={r.url}>
                            {r.parked
                              ? <span className="table-view__static-cell">{r.host || '—'}</span>
                              : <EditableCell editValue={r.url} placeholder="https://…"
                                  ariaLabel={`URL for cell ${r.pos}`}
                                  onCommit={(v) => { const u = normalizeUrl(v); if (u) void c.loadUrl(r.i, u) }}>
                                  {r.host || '—'}
                                </EditableCell>}
                          </td>
                        )
                        case 'ram': return (
                          <td key="ram" className={cx('table-view__td', 'table-view__td--mono')}>
                            {r.ram != null ? <ProgressMeter value={(r.ram / 1024) * 100} display={`${r.ram.toFixed(0)}MB`} novisual /> : '—'}
                          </td>
                        )
                        case 'cpu': return (
                          <td key="cpu" className={cx('table-view__td', 'table-view__td--mono')}>
                            {r.cpu != null ? <ProgressMeter value={r.cpu} display={`${r.cpu.toFixed(0)}%`} novisual /> : '—'}
                          </td>
                        )
                        case 'actions': return (
                          <td key="actions" className={cx('table-view__td', 'table-view__td--actions')} onClick={(e) => e.stopPropagation()}>
                            <span className="table-view__actions">
                              {r.parked ? (
                                // A parked cell has no live browser — offer the same two
                                // actions as its in-grid card: Activate (remount) / Delete.
                                <>
                                  <Button size="sm" variant="subtle" onClick={() => props.onActivateParked?.(r.i, r.partition)}>Activate</Button>
                                  <Button size="sm" variant="subtle" onClick={() => props.onDeleteParked?.(r.partition)}>Delete</Button>
                                </>
                              ) : (
                                <>
                                  <IconButton variant="bordered" size="sm" aria-label="Reload" title="Reload" onClick={() => void c.reload(r.i, 'normal')}><ReloadIcon size={14} /></IconButton>
                                  <IconButton variant="bordered" size="sm" aria-label={props.soloedSlot === r.i ? 'Unsolo' : 'Solo'} title={props.soloedSlot === r.i ? 'Unsolo' : 'Solo'} onClick={() => void c.solo(props.soloedSlot === r.i ? null : r.i)}><SoloIcon size={14} /></IconButton>
                                  <IconButton variant="bordered" size="sm" aria-label={r.muted ? 'Unmute' : 'Mute'} title={r.muted ? 'Unmute' : 'Mute'} onClick={() => void c.setMuted(r.i, !r.muted)}>{r.muted ? <MuteIcon size={14} /> : <UnmuteIcon size={14} />}</IconButton>
                                  <IconButton variant="bordered" size="sm" aria-label="Park" title="Park" onClick={() => void c.park(r.i)}><ParkIcon size={14} /></IconButton>
                                  <IconButton variant="bordered" size="sm" danger aria-label="Close" title="Close" onClick={() => void c.close(r.i)}><CloseIcon size={14} /></IconButton>
                                </>
                              )}
                            </span>
                          </td>
                        )
                        default: return null
                      }
                    })}
                  </tr>
                )
              })}
              {filtered.length === 0 && filterText.trim() && (
                <tr>
                  <td className="table-view__no-match" colSpan={visibleCols.length}>
                    No cells match “{filterText.trim()}”.{' '}
                    <button type="button" className="table-view__no-match-clear" onClick={onClearFilter}>
                      Clear filter
                    </button>
                  </td>
                </tr>
              )}
              {onAddCell && !filterText.trim() && (
                <tr className="table-view__add-row" onClick={onAddCell}>
                  <td className={cx('table-view__td', 'table-view__add-cell')} colSpan={visibleCols.length}>
                    + Add cell
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

    </div>
  )
}
