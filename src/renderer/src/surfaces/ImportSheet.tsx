import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownIcon, ArrowUpIcon, CheckIcon, ChevronDownIcon, FillDownIcon, SpinnerIcon } from '../ui/icons'
import { Dialog, DialogContent, Button, Input, Pill, SegmentedControl, Textarea, Tooltip, Menu, MenuTrigger, MenuContent, MenuItem, cx } from '../ui'
import {
  buildImportCells,
  broadcastFirstLine,
  applyProbeResults,
  alignEditLines,
  type ImportCell,
  type ImportEditLine,
  type ImportOptions,
  type ImportStatus,
} from '../lib/launchPlan'
import { useLaunchPresets } from '../lib/launchPresets'
import type { ProxyTestResult, LaunchPreset } from '../../../shared/types'
import './import.css'

const PROXY_HELP =
  'One proxy per line, pairing with each row. HTTP, HTTPS, SOCKS4 and SOCKS5 supported, with or without embedded credentials. Use ⇊ to apply the first line to every row.'
const URL_HELP =
  'One URL per line, pairing with each row. Use ⇊ to apply the first line to every row — e.g. the same site across a list of proxies.'

const STATUS_TONE: Record<ImportStatus, 'ok' | 'warn' | 'bad' | 'neutral'> = {
  ready: 'neutral',
  invalid: 'bad',
  'no-url': 'neutral',
  live: 'ok',
  slow: 'warn',
  unreachable: 'bad',
  'timed-out': 'bad',
  auth: 'bad',
}
function statusLabel(c: ImportCell): string {
  switch (c.status) {
    case 'ready': return 'ready'
    case 'invalid': return 'invalid'
    case 'no-url': return 'no URL · opens empty'
    case 'live': return `live · ${c.latencyMs}ms`
    case 'slow': return `slow · ${c.latencyMs}ms`
    case 'unreachable': return 'unreachable'
    case 'timed-out': return 'timed out'
    case 'auth': return 'auth error'
  }
}

const nonEmptyLines = (t: string): number => t.split('\n').filter((l) => l.trim() !== '').length

/** Preview columns, each click-to-sort. 'index' is the natural paste order. */
type PvSortKey = 'index' | 'label' | 'proxy' | 'url' | 'type' | 'geo' | 'status'
const PV_COLS: { key: PvSortKey; label: string }[] = [
  { key: 'index', label: '#' },
  { key: 'label', label: 'LABEL' },
  { key: 'url', label: 'URL' },
  { key: 'proxy', label: 'PROXY' },
  { key: 'type', label: 'TYPE' },
  { key: 'geo', label: 'GEO' },
  { key: 'status', label: 'STATUS' },
]
function pvSortValue(c: ImportCell, key: PvSortKey): string | number {
  switch (key) {
    case 'index': return c.index
    case 'label': return c.label ?? ''
    case 'proxy': return c.host ?? ''
    case 'url': return c.display ?? ''
    case 'type': return c.type ?? ''
    case 'geo': return c.cc ?? ''
    case 'status': return c.status
  }
}

export interface ImportSheetProps {
  open: boolean
  onClose: () => void
  gridRows: number
  gridCols: number
  /** Current cells (display order) — pre-fill the columns so the sheet edits the
   *  live grid in place; extra lines append. */
  existingCells: ImportEditLine[]
  /** Settings ▸ Default URL. Pre-fills the URLs column when the sheet opens on
   *  an empty grid (nothing to edit in place yet); ignored once cells exist. */
  defaultUrl?: string
  /** A Launch preset to load into the three columns when the sheet opens (from a
   *  rail preset click) — overrides the existing-cells / default-URL prefill. */
  initialPreset?: LaunchPreset | null
  onApply: (lines: ImportEditLine[], opts: ImportOptions) => void
}

/** A line-numbered mono paste column (Labels · Proxies · URLs) with a synced gutter. */
function PasteColumn({
  title,
  optional,
  help,
  value,
  onChange,
  broadcastRows,
}: {
  title: string
  optional?: boolean
  help?: string
  value: string
  onChange: (v: string) => void
  /** When set, shows a "fill first line down to all rows" (⇊) button whose
   *  target is this many rows (the total cell count). Absent = no button (Labels). */
  broadcastRows?: number
}): JSX.Element {
  const taRef = useRef<HTMLTextAreaElement>(null)
  const gutRef = useRef<HTMLDivElement>(null)
  const lineCount = value === '' ? 1 : value.split('\n').length
  const gutter = Array.from({ length: lineCount }, (_, i) => String(i + 1).padStart(2, '0')).join('\n')
  const sync = (): void => {
    if (gutRef.current && taRef.current) gutRef.current.scrollTop = taRef.current.scrollTop
  }
  // ⇊ enabled only when there's a first line to copy AND >1 row to fill (below
  // that the fill is a no-op — broadcastFirstLine guards it either way).
  const canBroadcast = broadcastRows !== undefined && broadcastRows > 1 && value.split('\n')[0].trim() !== ''
  return (
    <div className="import-sheet__col">
      <div className="import-sheet__col-head">
        <span className="import-sheet__col-title">
          {title}
          {optional && <span className="import-sheet__col-opt"> (optional)</span>}
          {help && (
            <Tooltip content={help}>
              <span className="import-sheet__help" role="img" aria-label={`${title} help`} tabIndex={0}>?</span>
            </Tooltip>
          )}
        </span>
        <span className="import-sheet__col-head-right">
          {broadcastRows !== undefined && (
            <Tooltip content={canBroadcast ? `Apply the first line to all ${broadcastRows} rows` : 'Apply the first line to all rows'}>
              <button
                type="button"
                className="import-sheet__broadcast"
                disabled={!canBroadcast}
                aria-label={`Apply the first line to all rows (${title})`}
                onClick={() => onChange(broadcastFirstLine(value, broadcastRows))}
              >
                <FillDownIcon size={13} />
              </button>
            </Tooltip>
          )}
          <span className="import-sheet__line-count">
            {lineCount} line{lineCount !== 1 ? 's' : ''}
          </span>
        </span>
      </div>
      <div className="import-sheet__col-box">
        <div ref={gutRef} className="import-sheet__gutter" aria-hidden>{gutter}</div>
        <Textarea
          ref={taRef}
          className="import-sheet__textarea"
          mono
          spellCheck={false}
          wrap="off"
          aria-label={`${title}${optional ? ' (optional)' : ''}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onScroll={sync}
        />
      </div>
    </div>
  )
}

/**
 * "Launch from list" — the Import sheet. Three line-numbered paste columns
 * (Labels · URLs · Proxies) pair into one isolated cell each, strictly by line.
 * To reuse one value across every row (e.g. the same site across a proxy list),
 * the URLs and Proxies columns each carry a ⇊ button that fills their first line
 * down to all rows. A grid toolbar (keep-current or manual C×R per-screen
 * window), an optional per-proxy Verify probe (resolving geo plus a
 * live/slow/unreachable status), and a preview table show exactly what launches.
 */
export function ImportSheet({ open, onClose, gridRows, gridCols, existingCells, defaultUrl, initialPreset, onApply }: ImportSheetProps): JSX.Element {
  const [labels, setLabels] = useState('')
  const [proxies, setProxies] = useState('')
  const [urls, setUrls] = useState('')
  // Launch presets (NAV-01): Load ▾ fills the columns; Save as preset… snapshots them.
  const { presets, save: savePreset } = useLaunchPresets()
  const [presetSaveMode, setPresetSaveMode] = useState(false)
  const [presetName, setPresetName] = useState('')
  const [gridMode, setGridMode] = useState<'auto' | 'manual'>('auto')
  const [manualRows, setManualRows] = useState(gridRows)
  const [manualCols, setManualCols] = useState(gridCols)
  const [results, setResults] = useState<ProxyTestResult[] | null>(null)
  const [verifying, setVerifying] = useState(false)
  // Sticky across an edit (unlike `results`, which the edit-invalidation effect
  // below clears): once a probe has run this session, "Verify proxies" becomes
  // "Re-verify proxies" instead of reverting to the pre-verify label, so an edit
  // doesn't read as "you never verified" when you did.
  const [hadVerified, setHadVerified] = useState(false)
  const [sortKey, setSortKey] = useState<PvSortKey>('index')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [colsH, setColsH] = useState(168)
  const bodyRef = useRef<HTMLDivElement>(null)
  const toggleSort = (k: PvSortKey): void => {
    if (k === sortKey) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    else {
      setSortKey(k)
      setSortDir('asc')
    }
  }

  const onDividerMouseDown = (e: React.MouseEvent): void => {
    e.preventDefault()
    const startY = e.clientY
    const startH = colsH
    const onMove = (ev: MouseEvent): void => {
      const next = Math.max(80, Math.min(420, startH + (ev.clientY - startY)))
      setColsH(next)
    }
    const onUp = (): void => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onUp)
    }
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onUp)
  }

  // A11Y-06: keyboard resize matching the app's other separators (arrows fine,
  // Page coarse, Home/End to the bounds) — the divider was drag-only.
  const onDividerKeyDown = (e: React.KeyboardEvent): void => {
    const FINE = 12
    const COARSE = 48
    let next: number | null = null
    if (e.key === 'ArrowUp') next = colsH - FINE
    else if (e.key === 'ArrowDown') next = colsH + FINE
    else if (e.key === 'PageUp') next = colsH - COARSE
    else if (e.key === 'PageDown') next = colsH + COARSE
    else if (e.key === 'Home') next = 80
    else if (e.key === 'End') next = 420
    if (next === null) return
    e.preventDefault()
    setColsH(Math.max(80, Math.min(420, next)))
  }

  // Pre-fill the columns from the CURRENT cells each time the sheet opens, so it
  // mirrors the live grid: line i edits cell i in place, extra lines at the
  // bottom append. Re-pulls on open (not while editing) so it reflects the grid.
  useEffect(() => {
    if (!open) return
    if (initialPreset) {
      // Opened from a rail preset — load its three columns verbatim.
      setLabels(initialPreset.labels)
      setProxies(initialPreset.proxies)
      setUrls(initialPreset.urls)
    } else {
      setLabels(existingCells.map((c) => c.label).join('\n'))
      setProxies(existingCells.map((c) => c.proxyLine).join('\n'))
      setUrls(existingCells.length > 0 ? existingCells.map((c) => c.url).join('\n') : (defaultUrl ?? ''))
    }
    setManualRows(gridRows); setManualCols(gridCols)
    setResults(null); setVerifying(false); setHadVerified(false)
    setSortKey('index'); setSortDir('asc')
    setPresetSaveMode(false); setPresetName('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // Load a preset's three columns into the sheet (from the footer Load ▾ menu).
  const loadPreset = (p: LaunchPreset): void => {
    setLabels(p.labels); setUrls(p.urls); setProxies(p.proxies)
  }
  const doSavePreset = (): void => {
    const nm = presetName.trim()
    if (!nm) return
    savePreset(nm, { labels, urls, proxies })
    setPresetSaveMode(false); setPresetName('')
  }

  const clearAll = (): void => {
    setLabels(''); setProxies(''); setUrls('')
    setResults(null); setVerifying(false); setHadVerified(false)
    setSortKey('index'); setSortDir('asc')
  }

  // Editing the inputs invalidates any prior probe — drop the results so the
  // STATUS column reverts to parse-time states until the user re-verifies.
  useEffect(() => { setResults(null) }, [labels, proxies, urls])

  const parseCells = useMemo(() => buildImportCells(labels, proxies, urls), [labels, proxies, urls])
  const cells = useMemo(() => (results ? applyProbeResults(parseCells, results) : parseCells), [parseCells, results])
  // Preview rows, sorted by the active column (ties keep paste order).
  const sortedCells = useMemo(() => {
    const dir = sortDir === 'asc' ? 1 : -1
    return [...cells].sort((a, b) => {
      const ka = pvSortValue(a, sortKey)
      const kb = pvSortValue(b, sortKey)
      const cmp = ka < kb ? -1 : ka > kb ? 1 : 0
      return cmp !== 0 ? cmp * dir : a.index - b.index
    })
  }, [cells, sortKey, sortDir])
  // Every parsed cell needs a slot — those WITH a URL launch, those WITHOUT
  // become placeholders ("NO URL SET"). No-URL no longer blocks launching.
  const count = cells.length
  // Primary-button label. On an EMPTY grid every URL'd row is a fresh launch, so
  // "Launch N cells" states the plan. On an EXISTING grid the sheet edits in place
  // (planGridEdits emits navigate / rename / relaunch / append — most rows don't
  // start a new browser), so "Launch N" would overstate; use the neutral "Apply
  // changes" there. LAUNCH-02, corrected: the count only means "launches" on an
  // empty grid.
  const launchingCount = cells.filter((c) => !!c.display).length
  const applyLabel = existingCells.length === 0 && launchingCount > 0
    ? `Launch ${launchingCount} cell${launchingCount !== 1 ? 's' : ''}`
    : 'Apply changes'

  // The per-screen window: manual sets it; auto keeps the current grid. C×R is
  // not a capacity, so every parsed cell launches regardless of the window.
  const grid = gridMode === 'manual'
    ? { rows: manualRows, cols: manualCols }
    : { rows: gridRows, cols: gridCols }

  const clampDim = (v: string, max: number): number => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) ? Math.min(max, Math.max(1, n)) : 1
  }

  const verify = async (): Promise<void> => {
    const lines = [...new Set(parseCells.map((c) => c.proxyLine).filter(Boolean))]
    if (lines.length === 0) return
    setVerifying(true)
    try {
      const r = await window.panoptly.testProxies(lines)
      setResults(r)
      setHadVerified(true)
    } finally {
      setVerifying(false)
    }
  }

  const apply = (): void => {
    // Line-aligned (not buildImportCells, which drops blanks) so line i maps to
    // grid cell i for edit-in-place; extra lines append.
    const lines = alignEditLines(labels, proxies, urls)
    onApply(lines, { mode: gridMode, rows: manualRows, cols: manualCols })
    onClose()
  }

  // Footer summary + per-status tallies.
  const urlN = nonEmptyLines(urls), proxyN = nonEmptyLines(proxies), labelN = nonEmptyLines(labels)
  const tally = (st: ImportStatus): number => cells.filter((c) => c.status === st).length
  const summaryBits = [
    `${urlN} URL${urlN !== 1 ? 's' : ''}`,
    `${proxyN} prox${proxyN !== 1 ? 'ies' : 'y'}`,
    `${labelN} label${labelN !== 1 ? 's' : ''}`,
    `${count} cell${count !== 1 ? 's' : ''}`,
  ]
  const tallyBits = ([
    ['live', tally('live')], ['slow', tally('slow')], ['unreachable', tally('unreachable')],
    ['timed out', tally('timed-out')], ['auth', tally('auth')], ['invalid', tally('invalid')],
    ['no URL', cells.filter((c) => c.status === 'no-url').length],
  ] as const).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`)
  const summary = [...summaryBits, ...tallyBits].join(' · ')

  const verified = results !== null

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        title="Launch from list"
        description="Each line is one isolated cell (label · URL · proxy). The columns are pre-filled with your current cells — edit a line to change that cell, add lines at the bottom to launch more."
        width={1240}
        className="import-sheet"
        footer={
          <>
            {presetSaveMode ? (
              <span className="import-sheet__preset-save">
                <Input
                  autoFocus
                  className="import-sheet__preset-name"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name"
                  aria-label="Preset name"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') doSavePreset()
                    else if (e.key === 'Escape') { setPresetSaveMode(false); setPresetName('') }
                  }}
                />
                <Button size="sm" variant="primary" disabled={!presetName.trim()} onClick={doSavePreset}>Save preset</Button>
                <Button size="sm" variant="subtle" onClick={() => { setPresetSaveMode(false); setPresetName('') }}>Cancel</Button>
              </span>
            ) : (
              <>
                <Menu>
                  <MenuTrigger asChild>
                    <Button size="sm" variant="subtle" disabled={presets.length === 0} iconRight={<ChevronDownIcon size={13} />}>
                      Load preset
                    </Button>
                  </MenuTrigger>
                  <MenuContent align="start">
                    {presets.map((p) => (
                      <MenuItem key={p.id} onSelect={() => loadPreset(p)}>{p.name}</MenuItem>
                    ))}
                  </MenuContent>
                </Menu>
                <Button size="sm" variant="subtle" disabled={count === 0} onClick={() => setPresetSaveMode(true)}>
                  Save as preset…
                </Button>
              </>
            )}
            <span className="import-sheet__summary" title={summary}>{summary}</span>
            <Button variant="subtle" disabled={urlN === 0 && proxyN === 0 && labelN === 0} onClick={clearAll}>Clear all</Button>
            <Button
              variant="subtle"
              className={cx(verified && 'import-sheet__verified-button')}
              disabled={verifying || proxyN === 0}
              iconLeft={verifying ? <SpinnerIcon size={14} className="import-sheet__spinner" /> : verified ? <CheckIcon size={14} /> : undefined}
              onClick={verify}
            >
              {verifying ? 'Verifying…' : verified ? 'Proxies verified' : hadVerified ? 'Re-verify proxies' : 'Verify proxies'}
            </Button>
            <Button variant="subtle" onClick={onClose}>Cancel</Button>
            <Button variant="primary" disabled={count === 0} onClick={apply}>
              {applyLabel}
            </Button>
          </>
        }
      >
        <div className="import-sheet__body" ref={bodyRef}>
          {/* Toolbar: the per-screen grid window (C×R is no longer a capacity, so
              there is no grow-to-fit or over-capacity policy — every cell launches
              and they page / scroll). */}
          <div className="import-sheet__toolbar">
            <div className="import-sheet__tool-group">
              <span className="import-sheet__tool-label">GRID</span>
              <SegmentedControl
                aria-label="Grid mode"
                value={gridMode}
                onValueChange={setGridMode}
                options={[
                  { value: 'auto', label: 'Keep current' },
                  { value: 'manual', label: 'C × R' },
                ]}
              />
              {gridMode === 'manual' && (
                <span className="import-sheet__manual-inputs">
                  <Input mono type="number" min={1} max={30} className="import-sheet__number-input" aria-label="Grid columns"
                    value={manualCols} onChange={(e) => setManualCols(clampDim(e.target.value, 30))} />
                  <span className="import-sheet__dim-x">×</span>
                  <Input mono type="number" min={1} max={20} className="import-sheet__number-input" aria-label="Grid rows"
                    value={manualRows} onChange={(e) => setManualRows(clampDim(e.target.value, 20))} />
                </span>
              )}
              <span className="import-sheet__grid-chip">{grid.cols}×{grid.rows} per screen</span>
            </div>
          </div>

          {/* Three paste columns */}
          <div className="import-sheet__cols" style={{ height: colsH }}>
            <PasteColumn title="Labels" value={labels} onChange={setLabels} />
            <span className="import-sheet__col-resize" aria-hidden><span /></span>
            <PasteColumn title="URLs" help={URL_HELP} value={urls} onChange={setUrls} broadcastRows={count} />
            <span className="import-sheet__col-resize" aria-hidden><span /></span>
            <PasteColumn title="Proxies" help={PROXY_HELP} value={proxies} onChange={setProxies} broadcastRows={count} />
          </div>

          {/* Drag handle between the paste area and the preview table. */}
          <div
            className="import-sheet__vertical-divider"
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize: drag or use arrow keys to adjust the textarea / table split"
            aria-valuemin={80}
            aria-valuemax={420}
            aria-valuenow={colsH}
            tabIndex={0}
            onMouseDown={onDividerMouseDown}
            onKeyDown={onDividerKeyDown}
          />

          {/* Preview table */}
          <div className="import-sheet__preview">
            <div className={cx('import-sheet__preview-row', 'import-sheet__preview-head')}>
              {PV_COLS.map((col) => (
                <button
                  key={col.key}
                  type="button"
                  className="import-sheet__preview-sort"
                  aria-label={`Sort by ${col.label === '#' ? 'cell number' : col.label.toLowerCase()}`}
                  onClick={() => toggleSort(col.key)}
                >
                  {col.label}
                  {/* Hide the caret on the natural #-ascending order so the
                      default preview matches the mock; show it once sorted. */}
                  {sortKey === col.key && !(col.key === 'index' && sortDir === 'asc') && (
                    <span className="import-sheet__preview-sort-arrow">
                      {sortDir === 'asc' ? <ArrowUpIcon size={10} /> : <ArrowDownIcon size={10} />}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="import-sheet__preview-body">
              {count === 0 ? (
                <div className="import-sheet__preview-empty">Paste URLs and proxies to preview the cells that will launch.</div>
              ) : (
                sortedCells.map((c) => (
                  <div className="import-sheet__preview-row" key={c.index}>
                    <span className="import-sheet__preview-num">{String(c.index).padStart(2, '0')}</span>
                    <span className={cx('import-sheet__preview-label', !c.label && 'import-sheet__muted')}>{c.label || '—'}</span>
                    <span className={cx('import-sheet__preview-url', !c.display && 'import-sheet__muted')}>{c.display || '—'}</span>
                    <span className={cx('import-sheet__preview-proxy', !c.host && 'import-sheet__muted')}>{c.host || '—'}</span>
                    <span>{c.type ? <Pill variant="soft">{c.type}</Pill> : <span className="import-sheet__muted">—</span>}</span>
                    <span className={cx('import-sheet__preview-geo', !c.cc && 'import-sheet__muted')}>{c.cc || '—'}</span>
                    <span><span className={cx('import-sheet__stat', `import-sheet__stat--${STATUS_TONE[c.status]}`)}>{statusLabel(c)}</span></span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
