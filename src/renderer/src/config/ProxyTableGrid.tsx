import * as React from 'react'
import {
  makeStyles,
  mergeClasses,
  tokens,
  DataGrid,
  DataGridHeader,
  DataGridHeaderCell,
  DataGridBody,
  DataGridRow,
  DataGridCell,
  createTableColumn,
  type TableColumnDefinition,
  type TableColumnSizingOptions,
  Input,
  Button,
  Tooltip,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
} from '@fluentui/react-components'
import {
  ChevronLeft16Regular,
  ChevronRight16Regular,
  ArrowClockwise16Regular,
  Dismiss16Regular,
  Speaker216Regular,
  SpeakerMute16Regular,
  Add16Regular,
  MoreHorizontal16Regular,
} from '@fluentui/react-icons'
import { useCellOverlay } from '../hooks/useCellOverlay'
import { CellActionItems } from '../cells/CellActionItems'
import { STATUS_TOKEN } from '../lib/cellStatus'
import { browserStatusTip, proxyStatusTip } from '../lib/loadErrors'
import { getProxyErrorLabel, getProxyErrorMessage } from '../lib/proxyErrorMessages'
import { TABLE_COLUMNS, OPTIONAL_IDS, NUM_WIDTH, type ColId } from './tableColumns'
import { proxyStatusLabelFor, type ConfigRow, type ProxyTableProps } from './ProxyTable'

/**
 * C24 PROOF-OF-CONCEPT — the proxy table re-implemented on Fluent DataGrid, with
 * the agreed workarounds: a FLEX "URL" column (others fixed-px, URL absorbs the
 * remaining width via a ResizeObserver — reproduces proportional fill AND
 * total-preserving resize), DataGrid's built-in composite keyboard cell-nav, and
 * the shared Columns popover for show/hide + reorder. Same props as ProxyTable, so
 * it's a drop-in on this branch. NOT the keeper — delete the branch if unwanted.
 */
const useStyles = makeStyles({
  scroll: { flex: 1, overflowY: 'auto', overflowX: 'hidden' },
  grid: { minWidth: '100%' },
  numCell: { fontFamily: tokens.fontFamilyMonospace, color: tokens.colorNeutralForeground4, fontSize: tokens.fontSizeBase200 },
  mono: { fontFamily: tokens.fontFamilyMonospace },
  cellInput: { width: '100%' },
  ipBtn: {
    border: 'none', background: 'transparent', padding: 0, width: '100%', textAlign: 'left',
    fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
    cursor: 'pointer', ':hover': { color: tokens.colorBrandForeground1 },
  },
  ipStatic: { cursor: 'default', ':hover': { color: tokens.colorNeutralForeground3 } },
  statusRow: { display: 'flex', alignItems: 'center', gap: tokens.spacingHorizontalSNudge },
  statusLabel: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, whiteSpace: 'nowrap' },
  statusDot: { width: '8px', height: '8px', borderRadius: tokens.borderRadiusCircular, flexShrink: 0 },
  statValue: { fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200, color: tokens.colorNeutralForeground2, fontVariantNumeric: 'tabular-nums' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXXS },
  rowHovered: { backgroundColor: tokens.colorBrandBackground2 },
  empty: { textAlign: 'center', padding: tokens.spacingVerticalXXL, color: tokens.colorNeutralForeground3 },
})

export function ProxyTableGrid(props: ProxyTableProps): JSX.Element {
  const styles = useStyles()
  const {
    rows, totalSlots, hoveredSlot, onHoverSlot, showProxyLabels,
    setLabelValues, setProxyValues, setUrlValues, scheduleVerify, commitProxy, commitUrl,
    urlEditing, setUrlEditing, onCloseCell, soloedSlot, cellStats,
    tableColumns: prefs, onClearFilters,
  } = props

  const scrollRef = React.useRef<HTMLDivElement>(null)
  const [containerW, setContainerW] = React.useState(0)
  React.useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = (): void => setContainerW(el.clientWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Visible columns in the saved order (# pinned first, Actions last). Reuse the
  // shared prefs the Columns popover edits.
  const ordered: ColId[] = React.useMemo(() => {
    const saved = (prefs.order ?? []).filter((id): id is ColId => OPTIONAL_IDS.includes(id as ColId))
    return ['num', ...saved, ...OPTIONAL_IDS.filter((id) => !saved.includes(id)), 'actions']
  }, [prefs.order])
  const visibleIds = ordered.filter((id) => {
    const def = TABLE_COLUMNS.find((c) => c.id === id)
    return def ? !def.optional || !prefs.hidden.includes(id) : false
  })

  // FLEX-URL workaround: fixed px for every column except URL, which absorbs the
  // leftover width — so the grid fills 100% and resizing a fixed column shrinks URL.
  const FIXED: Partial<Record<ColId, number>> = {
    num: NUM_WIDTH, proxy: 240, ip: 110, geo: 130, proxyStatus: 130, browser: 96, ram: 84, cpu: 76, actions: 150,
  }
  const sizing: TableColumnSizingOptions = React.useMemo(() => {
    const others = visibleIds.filter((id) => id !== 'url').reduce((s, id) => s + (FIXED[id] ?? 100), 0)
    const urlW = Math.max(200, containerW - others - 2)
    const out: TableColumnSizingOptions = {}
    for (const id of visibleIds) {
      const w = id === 'url' ? urlW : (FIXED[id] ?? 100)
      out[id] = { idealWidth: w, minWidth: id === 'num' ? NUM_WIDTH : 48 }
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleIds.join(','), containerW])

  const columns: TableColumnDefinition<ConfigRow>[] = React.useMemo(
    () =>
      visibleIds.map((id) => {
        const def = TABLE_COLUMNS.find((c) => c.id === id)!
        return createTableColumn<ConfigRow>({
          columnId: id,
          renderHeaderCell: () => def.label,
          renderCell: (row) => renderCell(id, row),
        })
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleIds.join(','), showProxyLabels, urlEditing, cellStats],
  )

  function renderCell(id: ColId, row: ConfigRow): React.ReactNode {
    const { i, live, muted, status, rawProxy, hasProxy, label, parsedProxy, verification: v, edited, displayUrl } = row
    const proxyValid = parsedProxy?.valid ?? false
    switch (id) {
      case 'num':
        return <span className={styles.numCell}>{i + 1}</span>
      case 'proxy':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS, width: '100%' }}>
            {showProxyLabels && (
              <Input size="small" appearance="filled-darker" value={label} placeholder="Nickname…"
                aria-label={`Cell ${i + 1} proxy label`} className={styles.cellInput}
                onChange={(_e, d) => setLabelValues((p) => { const n = [...p]; n[i] = d.value; return n })}
                input={{ style: { fontSize: tokens.fontSizeBase200, fontStyle: 'italic' } }} />
            )}
            <Input size="small" appearance="filled-darker" value={rawProxy} placeholder="user:pass@host:port"
              aria-label={`Cell ${i + 1} proxy`} className={mergeClasses(styles.mono, styles.cellInput)}
              title={live ? 'Press Enter to relaunch with this proxy' : 'Press Enter to launch with this proxy'}
              onChange={(_e, d) => { setProxyValues((p) => { const n = [...p]; n[i] = d.value; return n }); scheduleVerify(i) }}
              onKeyDown={(e) => { if (e.key === 'Enter') commitProxy(i, rawProxy) }}
              input={{ style: { fontSize: tokens.fontSizeBase200, color: parsedProxy && !proxyValid ? tokens.colorStatusDangerForeground1 : undefined } }} />
          </div>
        )
      case 'ip': {
        const ipCopyable = !!(v && !v.dead && !edited && v.ip)
        const ipDisplay = ipCopyable ? v!.ip : '—'
        return (
          <Tooltip content="Exit IP — click to copy" relationship="label" visible={ipCopyable ? undefined : false}>
            <button className={mergeClasses(styles.ipBtn, !ipCopyable && styles.ipStatic)}
              onClick={() => ipCopyable && navigator.clipboard.writeText(v!.ip).catch(() => {})}>{ipDisplay}</button>
          </Tooltip>
        )
      }
      case 'geo':
        return <span className={mergeClasses(styles.ipBtn, styles.ipStatic)}>{v && !v.dead && !edited && v.geo ? v.geo : '—'}</span>
      case 'proxyStatus': {
        const proxyStatusLabel = proxyStatusLabelFor({ hasProxy, edited, proxyValid, verified: !!v, dead: !!v?.dead, live, deadLabel: v ? getProxyErrorLabel(v) : '' })
        const statusColor = !hasProxy ? tokens.colorNeutralForeground4
          : edited ? (proxyValid ? tokens.colorStatusWarningForeground1 : tokens.colorStatusDangerForeground1)
          : v?.dead ? tokens.colorStatusDangerForeground1 : v ? tokens.colorStatusSuccessForeground1
          : live ? tokens.colorStatusWarningForeground1 : tokens.colorNeutralForeground4
        const proxyTip = proxyStatusTip({ hasProxy, checking: proxyStatusLabel === 'Checking…', verified: v && !v.dead ? { ip: v.ip, geo: v.geo } : undefined, dead: !!v?.dead, failMessage: hasProxy && !edited && v?.dead ? getProxyErrorMessage(v) : undefined })
        return (
          <div className={styles.statusRow}>
            <Tooltip content={proxyTip} relationship="label">
              <span role="img" className={styles.statusLabel} style={{ color: statusColor }}>{proxyStatusLabel}</span>
            </Tooltip>
            {live && edited && proxyValid && (
              <Tooltip content="Relaunch this cell with the edited proxy" relationship="label">
                <Button appearance="primary" size="small" icon={<ArrowClockwise16Regular />} aria-label={`Relaunch cell ${i + 1} to apply the edited proxy`} onClick={() => commitProxy(i, rawProxy)} />
              </Tooltip>
            )}
          </div>
        )
      }
      case 'url':
        return (
          <Input size="small" appearance="filled-darker" className={styles.cellInput} aria-label={`Cell ${i + 1} URL`}
            value={urlEditing.has(i) ? urlEditing.get(i)! : displayUrl} placeholder="https://…"
            title={live ? 'Press Enter to navigate' : 'Press Enter to store URL'}
            onChange={(_e, d) => setUrlEditing((p) => new Map(p).set(i, d.value))}
            onFocus={() => setUrlEditing((p) => new Map(p).set(i, displayUrl))}
            onBlur={() => { const val = urlEditing.get(i); setUrlEditing((p) => { const m = new Map(p); m.delete(i); return m }); if (val !== undefined) setUrlValues((p) => { const n = [...p]; n[i] = val; return n }) }}
            onKeyDown={(e) => { if (e.key === 'Enter') { const val = urlEditing.get(i) ?? displayUrl; commitUrl(i, val); setUrlEditing((p) => { const m = new Map(p); m.delete(i); return m }) } }}
            input={{ style: { fontSize: tokens.fontSizeBase200 } }} />
        )
      case 'browser': {
        const rawBrowser = live ? (status ?? 'idle') : 'empty'
        const dotColor = STATUS_TOKEN[rawBrowser] ?? STATUS_TOKEN.empty
        const browserLabel = rawBrowser === 'dead' ? 'error' : rawBrowser
        return (
          <Tooltip content={browserStatusTip(browserLabel, row.loadError)} relationship="label">
            <div className={styles.statusRow} role="img">
              <div className={styles.statusDot} style={{ backgroundColor: dotColor }} />
              <span className={styles.statusLabel} style={{ color: rawBrowser === 'empty' ? tokens.colorNeutralForeground4 : dotColor }}>{browserLabel}</span>
            </div>
          </Tooltip>
        )
      }
      case 'ram': {
        const stat = cellStats.get(i)
        return <span className={styles.statValue}>{live && stat ? `${Math.round(stat.ramMb)} MB` : '—'}</span>
      }
      case 'cpu': {
        const stat = cellStats.get(i)
        return <span className={styles.statValue}>{live && stat ? `${stat.cpuPercent.toFixed(1)}%` : '—'}</span>
      }
      case 'actions':
        return live ? (
          <div className={styles.actions}>
            <Tooltip content={status === 'loading' ? 'Stop' : 'Reload'} relationship="label">
              <Button appearance="subtle" size="small" icon={status === 'loading' ? <Dismiss16Regular /> : <ArrowClockwise16Regular />} onClick={() => window.panoptly.cell.reload(i, 'normal')} />
            </Tooltip>
            <Tooltip content={muted ? 'Unmute this cell' : 'Mute this cell'} relationship="label">
              <Button appearance="subtle" size="small" icon={muted ? <SpeakerMute16Regular /> : <Speaker216Regular />} onClick={() => window.panoptly.cell.setMuted(i, !muted)} />
            </Tooltip>
            <RowMenu slotIndex={i} rawProxy={rawProxy} verification={v} navUrl={displayUrl} soloed={soloedSlot === i} />
            <Tooltip content="Close cell" relationship="label">
              <Button appearance="subtle" size="small" icon={<Dismiss16Regular />} onClick={() => onCloseCell(i)} />
            </Tooltip>
          </div>
        ) : (
          <Button size="small" icon={<Add16Regular />} onClick={() => window.panoptly.cell.launch(i, rawProxy, displayUrl || 'about:blank')}>Launch</Button>
        )
      default:
        return null
    }
  }

  if (totalSlots === 0) {
    return <div className={styles.scroll} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.colorNeutralForeground4, fontSize: tokens.fontSizeBase200 }}>Set Rows and Cols in the toolbar to define your grid.</div>
  }

  return (
    <div className={styles.scroll} ref={scrollRef}>
      {rows.length === 0 ? (
        <div className={styles.empty}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: tokens.spacingVerticalS }}>
            <span>No slots match the current filters.</span>
            {onClearFilters && <Button size="small" appearance="subtle" onClick={onClearFilters}>Clear filters</Button>}
          </div>
        </div>
      ) : (
        <DataGrid
          className={styles.grid}
          items={rows}
          columns={columns}
          sortable
          resizableColumns
          columnSizingOptions={sizing}
          focusMode="composite"
          getRowId={(r) => r.i}
          size="small"
          aria-label="Proxy slots"
        >
          <DataGridHeader>
            <DataGridRow>
              {({ renderHeaderCell }) => <DataGridHeaderCell>{renderHeaderCell()}</DataGridHeaderCell>}
            </DataGridRow>
          </DataGridHeader>
          <DataGridBody<ConfigRow>>
            {({ item, rowId }) => (
              <DataGridRow<ConfigRow>
                key={rowId}
                className={hoveredSlot === item.i ? styles.rowHovered : undefined}
                onMouseEnter={() => onHoverSlot(item.i)}
                onMouseLeave={() => onHoverSlot(null)}
              >
                {({ renderCell }) => <DataGridCell>{renderCell(item)}</DataGridCell>}
              </DataGridRow>
            )}
          </DataGridBody>
        </DataGrid>
      )}
    </div>
  )
}

/** Per-row ⋯ overflow: Back/Forward + the shared cell actions. */
function RowMenu({ slotIndex, rawProxy, verification, navUrl, soloed }: {
  slotIndex: number; rawProxy: string; verification?: ConfigRow['verification']; navUrl: string; soloed: boolean
}): JSX.Element {
  const [open, setOpen] = React.useState(false)
  const overlay = useCellOverlay()
  return (
    <Menu open={open} onOpenChange={(_e, d) => { setOpen(d.open); overlay(d.open) }}>
      <MenuTrigger disableButtonEnhancement>
        <Tooltip content="More actions" relationship="label">
          <Button appearance="subtle" size="small" aria-label="More actions" icon={<MoreHorizontal16Regular />} />
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem icon={<ChevronLeft16Regular />} onClick={() => window.panoptly.cell.navigateBack(slotIndex)}>Back</MenuItem>
          <MenuItem icon={<ChevronRight16Regular />} onClick={() => window.panoptly.cell.navigateForward(slotIndex)}>Forward</MenuItem>
          <MenuDivider />
          <CellActionItems slotIndex={slotIndex} proxyRaw={rawProxy} proxyVerified={verification} navUrl={navUrl} soloed={soloed} includeClose={false} />
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}
