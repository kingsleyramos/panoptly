import { useEffect, useMemo, useRef, useState } from 'react'
import {
  RotateCw,
  Maximize2,
  Volume2,
  VolumeX,
  X,
  Pause,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  ListX,
} from 'lucide-react'
import { Button, ProgressMeter, cx } from '../ui'
import { STATUS_VAR } from '../lib/cellStatus'
import { normalizeUrl } from '../lib/launchPlan'
import { getProxyErrorLabel } from '../lib/proxyErrorMessages'
import { type TableFilter, filterCount } from './filter'
import type {
  GridStatePayload,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
} from '../../../shared/types'
import s from './tableview.module.css'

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
  /** Persisted per-column widths (px), keyed by column id. Overrides defaults. */
  columnWidths?: Record<string, number>
  /** Persist a dragged column width (App merges it into the table-column prefs). */
  onColumnWidth?: (id: string, width: number) => void
}

/** Ordered table columns: stable id + default width (px). `url` is the flexible
 *  column (no width) that absorbs slack; num/url/actions aren't resizable. The
 *  leading `num` column shows the row number, or a checkbox in Select mode. */
const TABLE_COLS: { id: string; w?: number; resizable?: boolean }[] = [
  { id: 'num', w: 44 },
  { id: 'status', w: 82, resizable: true },
  { id: 'result', w: 64, resizable: true },
  { id: 'label', w: 110, resizable: true },
  { id: 'proxy', w: 140, resizable: true },
  { id: 'type', w: 60, resizable: true },
  { id: 'ip', w: 106, resizable: true },
  { id: 'geo', w: 50, resizable: true },
  { id: 'city', w: 110, resizable: true },
  { id: 'latency', w: 72, resizable: true },
  { id: 'pstatus', w: 92, resizable: true },
  { id: 'url' },
  { id: 'ram', w: 74, resizable: true },
  { id: 'cpu', w: 74, resizable: true },
  { id: 'actions', w: 140 },
]
const COL_MIN_W = 40
const COL_MAX_W = 600
const COL_KBD_STEP = 12

interface Row {
  i: number
  live: boolean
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
  pstatus: 'verified' | 'down' | 'checking' | 'none'
  /** Categorised failure reason (auth / timeout / unreachable) for a down proxy,
   *  shown as the Proxy-status cell's hover tooltip. Empty unless down. */
  pstatusReason: string
  label: string
  ram: number | null
  cpu: number | null
}

const PSTATUS: Record<Row['pstatus'], { label: string; color: string }> = {
  verified: { label: 'VERIFIED', color: 'var(--status-live)' },
  down: { label: 'DOWN', color: 'var(--status-dead)' },
  checking: { label: 'CHECKING', color: 'var(--status-loading)' },
  none: { label: 'DIRECT', color: 'var(--faint)' },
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
 * An inline-editable table cell (interaction-map §7): shows `children` until
 * clicked, then swaps to an input. Enter / blur commits (only when changed),
 * Esc cancels. Click is stopped so editing never doubles as a row-select.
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
        className={s.editInput}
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
      className={s.editCell}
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
  const { cells, navStates, proxyVerified, cellStats, filterText, filter, onClearFilter, columnWidths, onColumnWidth } = props
  const [sortCol, setSortCol] = useState<SortCol>('num')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [selected, setSelected] = useState<Set<number>>(new Set())
  // Leaving Select mode drops any selection so a stale set can't drive the bulk bar.
  useEffect(() => {
    if (!props.selectMode) setSelected(new Set())
  }, [props.selectMode])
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
    // A focusable window-splitter: keyboard users resize with ← / → (matching the
    // rail/inspector resizers). ARIA requires aria-valuenow on a focusable separator.
    const w = Math.round(colWidth(col) ?? COL_MIN_W)
    const pct = Math.round((w / COL_MAX_W) * 100)
    const nudge = (delta: number): void =>
      onColumnWidth?.(col.id, Math.min(COL_MAX_W, Math.max(COL_MIN_W, w + delta)))
    return (
      <span
        className={s.colResize}
        role="separator"
        aria-orientation="vertical"
        aria-label={`Resize ${id} column`}
        aria-valuenow={w}
        aria-valuemin={COL_MIN_W}
        aria-valuemax={COL_MAX_W}
        aria-valuetext={`${id} column, ${pct}%`}
        tabIndex={0}
        onMouseDown={(e) => startColResize(col, e)}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault()
            nudge(-COL_KBD_STEP)
          } else if (e.key === 'ArrowRight') {
            e.preventDefault()
            nudge(COL_KBD_STEP)
          }
        }}
      />
    )
  }

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = []
    for (const cell of cells) {
      const i = cell.slotIndex
      const nav = navStates.get(i)
      const url = nav?.url ?? ''
      const proxy = cell.proxy
      const hasProxy = !!proxy?.raw
      const status = cell.status
      const live = cell.state === 'live'
      const active =
        live ||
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
            : 'checking'
      const stat = cellStats.get(i)
      out.push({
        i,
        live,
        status,
        statusLabel: status ?? 'idle',
        httpStatus: live ? (nav?.httpStatus ?? null) : null,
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
        pstatusReason: pv ? getProxyErrorLabel(pv) : '',
        label: proxy?.label ?? '',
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
        ? r.i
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
  const toggleAll = (): void =>
    setSelected(allSelected ? new Set() : new Set(filteredSlots))
  const toggleOne = (i: number): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      next.has(i) ? next.delete(i) : next.add(i)
      return next
    })

  const filterActive = filterText.trim() !== '' || filterCount(filter) > 0
  // Bulk acts on the explicit checkbox selection, or — if none — the active
  // filter's result set ("N filtered"), mirroring the prototype's scoping.
  const bulkTargets = selCount > 0 ? filteredSlots.filter((i) => selected.has(i)) : filterActive ? filteredSlots : []
  const bulk = (fn: (slot: number) => void): void => {
    bulkTargets.forEach(fn)
    setSelected(new Set())
  }

  const Arrow = ({ col }: { col: SortCol }): JSX.Element | null =>
    col === sortCol ? (
      <span className={s.sortArrow}>{sortDir === 'asc' ? <ArrowUp size={11} /> : <ArrowDown size={11} />}</span>
    ) : null

  return (
    <div className={s.wrap} data-testid="table-view">
      {/* Bulk-action bar — only when rows are selected/filtered. No sticky
          "N cells" count bar otherwise (the footer ResourceBar carries counts). */}
      {bulkTargets.length > 0 && (
        <div className={s.bulkBar} data-testid="bulk-bar">
          <span className={s.bulkCount}>
            {bulkTargets.length} {selCount > 0 ? 'selected' : 'filtered'}
          </span>
          <Button size="sm" variant="subtle" iconLeft={<ShieldCheck size={14} />} onClick={() => bulk((i) => void c.verify(i))}>
            Verify
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<RotateCw size={14} />} onClick={() => bulk((i) => void c.reload(i, 'normal'))}>
            Reload
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<VolumeX size={14} />} onClick={() => bulk((i) => void c.setMuted(i, true))}>
            Mute
          </Button>
          <Button size="sm" variant="subtle" iconLeft={<X size={14} />} onClick={() => bulk((i) => void c.close(i))}>
            Close
          </Button>
          {selCount > 0 && (
            <button className={s.ipBtn} style={{ color: 'var(--dim)' }} onClick={() => setSelected(new Set())}>
              Clear
            </button>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className={s.empty}>
          <ListX size={26} />
          {rows.length === 0 ? (
            <div>No active cells. Use the Launch button in the top bar to add cells.</div>
          ) : (
            <>
              <div>No cells match “{filterText.trim()}”.</div>
              <Button size="sm" variant="subtle" onClick={onClearFilter}>
                Clear filter
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className={s.scroll}>
          <table className={s.table}>
            <colgroup>
              {TABLE_COLS.map((col) => (
                <col key={col.id} style={{ width: colWidth(col) }} />
              ))}
            </colgroup>
            <thead className={s.thead}>
              <tr>
                {props.selectMode ? (
                  <th>
                    <input className={s.check} type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
                  </th>
                ) : (
                  <th className={s.sortable} onClick={() => toggleSort('num')}>
                    #<Arrow col="num" />
                  </th>
                )}
                <th className={s.sortable} onClick={() => toggleSort('browser')}>
                  Status<Arrow col="browser" />
                  {resizer('status')}
                </th>
                <th>Result{resizer('result')}</th>
                <th>Label{resizer('label')}</th>
                <th className={s.sortable} onClick={() => toggleSort('proxy')}>
                  Proxy<Arrow col="proxy" />
                  {resizer('proxy')}
                </th>
                <th>Type{resizer('type')}</th>
                <th>Exit IP{resizer('ip')}</th>
                <th>Geo{resizer('geo')}</th>
                <th>City{resizer('city')}</th>
                <th className={s.sortable} onClick={() => toggleSort('latency')}>
                  Latency<Arrow col="latency" />
                  {resizer('latency')}
                </th>
                <th>Proxy status{resizer('pstatus')}</th>
                <th className={s.sortable} onClick={() => toggleSort('url')}>
                  URL<Arrow col="url" />
                </th>
                <th>RAM{resizer('ram')}</th>
                <th>CPU{resizer('cpu')}</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const ps = PSTATUS[r.pstatus]
                return (
                  <tr
                    key={r.i}
                    className={cx(s.tr, selected.has(r.i) && s.trSelected, props.hoveredSlot === r.i && s.trHovered)}
                    onMouseEnter={() => props.onHoverSlot(r.i)}
                    onMouseLeave={() => props.onHoverSlot(null)}
                    onClick={() => props.onSelectCell(r.i)}
                  >
                    <td
                      className={cx(s.td, s.num)}
                      style={{ borderLeftColor: r.live ? STATUS_VAR[r.status ?? 'idle'] : 'transparent' }}
                      onClick={props.selectMode ? (e) => e.stopPropagation() : undefined}
                    >
                      {props.selectMode ? (
                        <input className={s.check} type="checkbox" checked={selected.has(r.i)} onChange={() => toggleOne(r.i)} aria-label={`Select cell ${r.i + 1}`} />
                      ) : (
                        r.i + 1
                      )}
                    </td>
                    <td className={s.td}>
                      <span className={s.statusCell}>
                        <span className={s.dot} style={{ background: STATUS_VAR[r.status ?? 'idle'] }} />
                        {r.statusLabel}
                      </span>
                    </td>
                    <td className={s.td}>
                      {r.httpStatus != null ? (
                        <span className={s.resultBadge} style={{ color: resultColor(r.httpStatus) }}>
                          {r.httpStatus}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={s.td} title={r.label || r.host}>
                      <EditableCell
                        editValue={r.label}
                        placeholder={String(r.i + 1).padStart(2, '0')}
                        ariaLabel={`Label for cell ${r.i + 1}`}
                        onCommit={(v) => void c.setLabel(r.i, v)}
                      >
                        {r.label || String(r.i + 1).padStart(2, '0')}
                      </EditableCell>
                    </td>
                    <td className={cx(s.td, s.tdMono)} title={r.proxyText}>
                      <EditableCell
                        editValue={r.proxyText}
                        placeholder="host:port:user:pass"
                        ariaLabel={`Proxy for cell ${r.i + 1}`}
                        onCommit={(v) => void c.launch(r.i, v, r.url || 'about:blank', false)}
                      >
                        {r.proxyText || '—'}
                      </EditableCell>
                    </td>
                    <td className={cx(s.td, s.tdMono)}>
                      {r.proxyType === '—' ? '—' : r.proxyType.toUpperCase()}
                    </td>
                    <td className={cx(s.td, s.tdMono)}>
                      {r.ip ? (
                        <button className={s.ipBtn} title="Copy" onClick={(e) => { e.stopPropagation(); copy(r.ip) }}>
                          {r.ip}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={s.td} title={r.geo}>
                      {r.cc ? <span className={s.geoCC}>{r.cc}</span> : '—'}
                    </td>
                    <td className={s.td} title={r.geo}>
                      {r.city ? (
                        <span className={s.geoCity}>{r.city}</span>
                      ) : !r.cc && r.geo ? (
                        r.geo
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={cx(s.td, s.tdMono)}>
                      {r.latencyMs != null ? `${r.latencyMs}ms` : '—'}
                    </td>
                    <td className={s.td} title={r.pstatusReason || undefined}>
                      <span className={s.pill} style={{ color: ps.color, background: `color-mix(in srgb, ${ps.color} 16%, transparent)` }}>
                        {ps.label}
                      </span>
                    </td>
                    <td className={cx(s.td, s.tdMono)} title={r.url}>
                      <EditableCell
                        editValue={r.url}
                        placeholder="https://…"
                        ariaLabel={`URL for cell ${r.i + 1}`}
                        onCommit={(v) => {
                          const u = normalizeUrl(v)
                          if (u) void c.loadUrl(r.i, u)
                        }}
                      >
                        {r.host || '—'}
                      </EditableCell>
                    </td>
                    <td className={cx(s.td, s.tdMono)}>
                      {r.ram != null ? (
                        <ProgressMeter value={(r.ram / 1024) * 100} display={`${r.ram.toFixed(0)}MB`} novisual />
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={cx(s.td, s.tdMono)}>
                      {r.cpu != null ? (
                        <ProgressMeter value={r.cpu} display={`${r.cpu.toFixed(0)}%`} novisual />
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className={s.td} onClick={(e) => e.stopPropagation()}>
                      <span className={s.actions}>
                        <button className={s.iconBtn} title="Reload" onClick={() => void c.reload(r.i, 'normal')}><RotateCw size={14} /></button>
                        <button className={s.iconBtn} title={props.soloedSlot === r.i ? 'Unsolo' : 'Solo'} onClick={() => void c.solo(props.soloedSlot === r.i ? null : r.i)}><Maximize2 size={14} /></button>
                        <button className={s.iconBtn} title={r.muted ? 'Unmute' : 'Mute'} onClick={() => void c.setMuted(r.i, !r.muted)}>{r.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}</button>
                        <button className={s.iconBtn} title="Park" onClick={() => void c.park(r.i)}><Pause size={14} /></button>
                        <button className={s.iconBtn} title="Close" onClick={() => void c.close(r.i)}><X size={14} /></button>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

    </div>
  )
}
