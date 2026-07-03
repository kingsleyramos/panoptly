import { useEffect, useMemo, useRef, useState } from 'react'
import { rangeInOrder } from '../lib/selectionRange'
import { type TableColDef, TABLE_COL_DEFS } from './tableColumns'
import { ActivateIcon, ArrowDownIcon, ArrowUpIcon, CloseIcon, DeleteIcon, MuteIcon, ParkIcon, ReloadIcon, SoloIcon, UnmuteIcon, VerifyIcon } from '../ui/icons'
import { Button, IconButton, Pill, ProgressMeter, Tooltip, cx } from '../ui'
import { STATUS_VAR } from '../lib/cellStatus'
import { normalizeUrl } from '../lib/launchPlan'
import { type TableFilter, filterCount } from './filter'
import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
} from '../../../shared/types'
import { buildTableRows, type Row, type CellInfoT } from './tableRows'
import './tableview.css'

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

const TABLE_COLS: { id: string; label: string; w?: number; resizable?: boolean }[] = TABLE_COL_DEFS
const COL_MIN_W = 40
const COL_MAX_W = 400
/** The Select-checkbox column (Select mode only): a sticky-left anchor, not a
 *  member of TABLE_COL_DEFS (never reorderable / hideable). */
const SELECT_COL: TableColDef = { id: 'select', label: '', w: 40, pinned: true }
const SELECT_W = 40

// VIS-04: the *-text token variants, not the bare status vars — this paints
// pill TEXT, and the bare vars fail AA as text on light-theme surfaces.
const PSTATUS: Record<Row['pstatus'], { label: string; color: string }> = {
  verified: { label: 'VERIFIED', color: 'var(--status-live-text)' },
  // Proxy configured but exit IP equals the real IP — the real IP is exposed.
  leak: { label: 'LEAK', color: 'var(--status-dead-text)' },
  down: { label: 'DOWN', color: 'var(--status-dead-text)' },
  checking: { label: 'CHECKING', color: 'var(--status-loading-text)' },
  none: { label: 'DIRECT', color: 'var(--faint)' },
  // A parked proxied cell we never verified — last status is simply unknown.
  unknown: { label: '—', color: 'var(--faint)' },
}

/** Request-result badge colour: 2xx reads as healthy (green), everything else
 *  (3xx redirects, 4xx/5xx) as a caution amber — matching the design mock. */
function resultColor(code: number): string {
  return code >= 200 && code < 300 ? 'var(--status-live)' : 'var(--status-loading)'
}

function copy(text: string): void {
  if (text) void navigator.clipboard.writeText(text).catch(() => {})
}

/**
 * An inline-editable table cell: shows `children` until clicked, then swaps to
 * an input. Enter OR blur (clicking away) commits; Esc cancels. Committing an
 * edited value fires `onCommit` — for Proxy / URL that launches or navigates the
 * cell, so the caller is responsible for routing a placeholder vs a live cell
 * correctly. Click is stopped so editing never doubles as a row-select.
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
  // Defensive: Escape unmounts the input, and IF a trailing blur were delivered
  // it would run commit() with the still-typed draft and apply the discarded
  // edit (for URL/Proxy that navigates or relaunches the cell). React doesn't
  // fire onBlur on unmount today (verified in Electron — Escape cancels cleanly),
  // so this is belt-and-suspenders against that ordering, not a live bug.
  const cancelledRef = useRef(false)
  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])
  const commit = (): void => {
    if (cancelledRef.current) {
      cancelledRef.current = false
      return
    }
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
            cancelledRef.current = true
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
      const w = Math.min(COL_MAX_W, Math.max(COL_MIN_W, colDragRef.current.startW + (ev.clientX - colDragRef.current.startX)))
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
  // A11Y-06: keyboard resize matching the app's other separators (arrows fine,
  // Shift+arrows coarse, Home to the floor) — the handle was drag-only.
  const onColResizeKeyDown = (col: { id: string; w?: number }, e: React.KeyboardEvent): void => {
    if (!onColumnWidth) return
    const FINE = 8
    const COARSE = 32
    const cur = colWidth(col) ?? COL_MIN_W
    let next: number | null = null
    if (e.key === 'ArrowLeft') next = cur - (e.shiftKey ? COARSE : FINE)
    else if (e.key === 'ArrowRight') next = cur + (e.shiftKey ? COARSE : FINE)
    else if (e.key === 'Home') next = COL_MIN_W
    else if (e.key === 'End') next = COL_MAX_W
    if (next === null) return
    e.preventDefault()
    onColumnWidth(col.id, Math.min(COL_MAX_W, Math.max(COL_MIN_W, Math.round(next))))
  }
  const resizer = (id: string): JSX.Element | null => {
    const col = TABLE_COLS.find((co) => co.id === id)
    if (!onColumnWidth || !col?.resizable) return null
    const w = colWidth(col) ?? COL_MIN_W
    const pct = Math.round(((w - COL_MIN_W) / (COL_MAX_W - COL_MIN_W)) * 100)
    return (
      <span
        className="table-view__col-resize"
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${col.label} column`}
        aria-valuemin={COL_MIN_W}
        aria-valuemax={COL_MAX_W}
        aria-valuenow={w}
        aria-valuetext={`${col.label} column, ${pct}%`}
        tabIndex={0}
        onMouseDown={(e) => startColResize(col, e)}
        onKeyDown={(e) => onColResizeKeyDown(col, e)}
        onClick={(e) => e.stopPropagation()}
      />
    )
  }

  const rows = useMemo<Row[]>(
    () => buildTableRows(cells, navStates, proxyVerified, cellStats),
    [cells, navStates, proxyVerified, cellStats],
  )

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
  const applySelected = (next: Set<number>): void => {
    if (controlled) props.onSetSlots?.(next); else setInternalSelected(next)
  }
  // Range selection: Shift + an existing anchor selects the contiguous range in
  // the CURRENT visible (sorted+filtered) order; a plain pick toggles + re-anchors.
  const anchorRef = useRef<number | null>(null)
  const onRowActivate = (i: number, e: { shiftKey: boolean }): void => {
    if (!props.selectMode) { props.onSelectCell(i); return }
    if (e.shiftKey && anchorRef.current !== null) {
      const range = rangeInOrder(filteredSlots, anchorRef.current, i)
      if (range.length > 0) {
        const next = new Set(selected)
        range.forEach((s) => next.add(s))
        applySelected(next)
        return
      }
    }
    anchorRef.current = i
    toggleOne(i)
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
  // TBL-04: aria-sort on the active sortable header ("none" for the other
  // sortable columns, so assistive tech knows the column is sortable but idle).
  const ariaSort = (col: SortCol): 'ascending' | 'descending' | 'none' =>
    col !== sortCol ? 'none' : sortDir === 'asc' ? 'ascending' : 'descending'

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
          <Button size="sm" variant="subtle" iconLeft={<ReloadIcon size={14} />} onClick={() => { void window.panoptly.reloadMany(bulkTargets, 'normal'); if (uncontrolledSelected) clearSelection() }}>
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
                      <th key="num" className={cx('table-view__sortable', 'table-view__sticky', 'table-view__sticky--edge')} style={{ left: props.selectMode ? SELECT_W : 0 }} onClick={() => toggleSort('num')} aria-sort={ariaSort('num')}>#<Arrow col="num" /></th>
                    )
                    case 'status': return <th key="status" className="table-view__sortable" onClick={() => toggleSort('browser')} aria-sort={ariaSort('browser')}>Status<Arrow col="browser" />{resizer('status')}</th>
                    case 'result': return <th key="result">Result{resizer('result')}</th>
                    case 'label': return <th key="label">Label{resizer('label')}</th>
                    case 'proxy': return <th key="proxy" className="table-view__sortable" onClick={() => toggleSort('proxy')} aria-sort={ariaSort('proxy')}>Proxy<Arrow col="proxy" />{resizer('proxy')}</th>
                    case 'type': return <th key="type">Type{resizer('type')}</th>
                    case 'ip': return <th key="ip">Exit IP{resizer('ip')}</th>
                    case 'geo': return <th key="geo">Geo{resizer('geo')}</th>
                    case 'city': return <th key="city">City{resizer('city')}</th>
                    case 'latency': return <th key="latency" className="table-view__sortable" onClick={() => toggleSort('latency')} aria-sort={ariaSort('latency')}>Latency<Arrow col="latency" />{resizer('latency')}</th>
                    case 'pstatus': return <th key="pstatus">Proxy status{resizer('pstatus')}</th>
                    case 'url': return <th key="url" className="table-view__sortable" onClick={() => toggleSort('url')} aria-sort={ariaSort('url')}>URL<Arrow col="url" />{resizer('url')}</th>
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
                    // selection (Shift-click extends a range from the anchor row),
                    // keeping table↔grid in sync via the lifted selectedSlots;
                    // otherwise it focuses the cell for the inspector.
                    onClick={(e) => onRowActivate(r.i, e)}
                  >
                    {visibleCols.map((col) => {
                      switch (col.id) {
                        case 'select': return (
                          // Leftmost sticky cell in select mode → it carries the status line.
                          <td key="select" className={cx('table-view__td', 'table-view__sticky', 'table-view__select-col')} style={{ left: 0, boxShadow: statusLine }}>
                            {/* The checkbox routes through onRowActivate too, so a
                                Shift-click on it (not just the row) range-selects.
                                Controlled + readOnly: onRowActivate owns the toggle. */}
                            <input className="table-view__check" type="checkbox" checked={selected.has(r.i)} readOnly onClick={(e) => { e.stopPropagation(); onRowActivate(r.i, e) }} aria-label={`Select cell ${r.pos}`} />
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
                              : <EditableCell editValue={r.proxyText} placeholder="user:pass@host:port"
                                  ariaLabel={`Proxy for cell ${r.pos}`}
                                  onCommit={(v) => {
                                    // A live cell relaunches through the new proxy; a not-yet-launched
                                    // placeholder just stores it (setPlaceholder only launches on a URL),
                                    // so setting a proxy first doesn't spawn a blank browser.
                                    if (r.live) void c.launch(r.i, v, r.url || 'about:blank', false)
                                    else void c.setPlaceholder({ slotIndex: r.i, proxyLine: v })
                                  }}>
                                  {r.proxyText || '—'}
                                </EditableCell>}
                          </td>
                        )
                        case 'type': return <td key="type" className={cx('table-view__td', 'table-view__td--mono')}>{r.proxyType === '—' ? '—' : r.proxyType.toUpperCase()}</td>
                        case 'ip': return (
                          <td key="ip" className={cx('table-view__td', 'table-view__td--mono')}>
                            {r.ip
                              ? <button className="table-view__ip-btn" title="Copy" onClick={(e) => { e.stopPropagation(); copy(r.ip) }}>{r.ip}</button>
                              : r.ipPending
                                ? <span className="table-view__verifying">Verifying…</span>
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
                            <Pill variant="soft" color={ps.color}>{ps.label}</Pill>
                          </td>
                        )
                        case 'url': return (
                          // Show the FULL URL (path + query), not just the host — it
                          // ellipsis-truncates to the column width, shows in full on hover
                          // (title) and when the column is widened, and is the edit value.
                          <td key="url" className={cx('table-view__td', 'table-view__td--mono')} title={r.url}>
                            {r.parked
                              ? <span className="table-view__static-cell">{r.url || '—'}</span>
                              : <EditableCell editValue={r.url} placeholder="https://…"
                                  ariaLabel={`URL for cell ${r.pos}`}
                                  onCommit={(v) => {
                                    const u = normalizeUrl(v)
                                    if (!u) return
                                    // A live cell navigates in place; a not-yet-launched placeholder
                                    // needs setPlaceholder (which launches it) — loadUrl no-ops when
                                    // there's no browser yet, which read as "typing a URL does nothing".
                                    if (r.live) void c.loadUrl(r.i, u)
                                    else void c.setPlaceholder({ slotIndex: r.i, url: u })
                                  }}>
                                  {r.url || '—'}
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
                                // Icon buttons (not text) so the Actions column keeps a
                                // consistent width/rhythm between parked and live rows (TBL-06).
                                <>
                                  <Tooltip content="Activate"><IconButton variant="bordered" size="sm" aria-label="Activate" title="Activate" onClick={() => props.onActivateParked?.(r.i, r.partition)}><ActivateIcon size={14} /></IconButton></Tooltip>
                                  <Tooltip content="Delete"><IconButton variant="bordered" size="sm" danger aria-label="Delete" title="Delete" onClick={() => props.onDeleteParked?.(r.partition)}><DeleteIcon size={14} /></IconButton></Tooltip>
                                </>
                              ) : (
                                <>
                                  <Tooltip content="Reload"><IconButton variant="bordered" size="sm" aria-label="Reload" title="Reload" onClick={() => void c.reload(r.i, 'normal')}><ReloadIcon size={14} /></IconButton></Tooltip>
                                  <Tooltip content={props.soloedSlot === r.i ? 'Collapse' : 'Expand'}><IconButton variant="bordered" size="sm" aria-label={props.soloedSlot === r.i ? 'Collapse' : 'Expand'} title={props.soloedSlot === r.i ? 'Collapse' : 'Expand'} onClick={() => void c.solo(props.soloedSlot === r.i ? null : r.i)}><SoloIcon size={14} /></IconButton></Tooltip>
                                  <Tooltip content={r.muted ? 'Unmute' : 'Mute'}><IconButton variant="bordered" size="sm" aria-label={r.muted ? 'Unmute' : 'Mute'} title={r.muted ? 'Unmute' : 'Mute'} onClick={() => void c.setMuted(r.i, !r.muted)}>{r.muted ? <MuteIcon size={14} /> : <UnmuteIcon size={14} />}</IconButton></Tooltip>
                                  <Tooltip content="Park"><IconButton variant="bordered" size="sm" aria-label="Park" title="Park" onClick={() => void c.park(r.i)}><ParkIcon size={14} /></IconButton></Tooltip>
                                  <Tooltip content="Close"><IconButton variant="bordered" size="sm" danger aria-label="Close" title="Close" onClick={() => void c.close(r.i)}><CloseIcon size={14} /></IconButton></Tooltip>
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
              {filtered.length === 0 && (filterText.trim() || filterCount(filter) > 0) && (
                <tr>
                  <td className="table-view__no-match" colSpan={visibleCols.length}>
                    {filterText.trim() ? `No cells match “${filterText.trim()}”.` : 'No cells match the current filter.'}{' '}
                    <button type="button" className="table-view__no-match-clear" onClick={onClearFilter}>
                      Clear filter
                    </button>
                  </td>
                </tr>
              )}
              {onAddCell && !filterText.trim() && filterCount(filter) === 0 && (
                <tr className="table-view__add-row" onClick={onAddCell}>
                  <td className={cx('table-view__td', 'table-view__add-cell')} colSpan={visibleCols.length}>
                    {rows.length === 0 ? 'No cells yet. + Add cell, or Launch a list.' : '+ Add cell'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

    </div>
  )
}
