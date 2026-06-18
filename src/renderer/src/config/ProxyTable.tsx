import * as React from 'react'
import {
  makeStyles,
  mergeClasses,
  tokens,
  Table,
  TableHeader,
  TableHeaderCell,
  TableBody,
  TableRow,
  TableCell,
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
} from '@fluentui/react-icons'
import { useCellOverlay } from '../hooks/useCellOverlay'
import { getProxyErrorLabel, getProxyErrorMessage } from '../lib/proxyErrorMessages'
import type {
  CellStatus,
  CellProxyVerifiedPayload,
  ProxyConfig,
  ReloadMode,
} from '../../../shared/types'

export type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url'
export type SortDir = 'asc' | 'desc'

/** One derived row of the config table (shape produced by ConfigPanel.allRows). */
export interface ConfigRow {
  i: number
  live: boolean
  muted: boolean
  status: CellStatus | null
  currentUrl: string
  rawProxy: string
  hasProxy: boolean
  label: string
  parsedProxy: ProxyConfig | null
  verification?: CellProxyVerifiedPayload
  displayUrl: string
  proxyStatusKey: string
  geoKey: string
  browserStatusKey: string
  urlKey: string
}

interface ProxyTableProps {
  rows: ConfigRow[]
  totalSlots: number
  sortCol: SortCol
  sortDir: SortDir
  onSort: (c: SortCol) => void
  hoveredSlot: number | null
  onHoverSlot: (s: number | null) => void
  showProxyLabels: boolean
  setLabelValues: React.Dispatch<React.SetStateAction<string[]>>
  setProxyValues: React.Dispatch<React.SetStateAction<string[]>>
  setUrlValues: React.Dispatch<React.SetStateAction<string[]>>
  scheduleVerify: (i: number) => void
  commitProxy: (i: number, raw: string) => void
  commitUrl: (i: number, url: string) => void
  urlEditing: Map<number, string>
  setUrlEditing: React.Dispatch<React.SetStateAction<Map<number, string>>>
  onCloseCell: (i: number) => void
}

/** Browser-status dot color, mapped to Fluent status tokens. */
const STATUS_TOKEN: Record<string, string> = {
  live: tokens.colorStatusSuccessForeground1,
  loading: tokens.colorStatusWarningForeground1,
  error: tokens.colorStatusDangerForeground1,
  dead: tokens.colorStatusDangerForeground1,
  idle: tokens.colorBrandForeground1,
  empty: tokens.colorNeutralForeground4,
}

const useStyles = makeStyles({
  scroll: { flex: 1, overflowY: 'auto', overflowX: 'hidden' },
  table: { tableLayout: 'fixed', width: '100%' },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 1,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  headerCell: { fontSize: tokens.fontSizeBase200, height: '32px' },
  row: { cursor: 'default' },
  rowHovered: {
    backgroundColor: tokens.colorBrandBackground2,
    outline: `1px solid ${tokens.colorBrandStroke2}`,
    outlineOffset: '-1px',
  },
  numCell: {
    fontFamily: tokens.fontFamilyMonospace,
    color: tokens.colorNeutralForeground4,
    fontSize: tokens.fontSizeBase200,
  },
  proxyCell: { display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', paddingBottom: '4px' },
  mono: { fontFamily: tokens.fontFamilyMonospace },
  ipBtn: {
    border: 'none',
    background: 'transparent',
    padding: 0,
    width: '100%',
    textAlign: 'left',
    fontFamily: tokens.fontFamilyMonospace,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    ':hover': { color: tokens.colorBrandForeground1 },
  },
  ipBtnStatic: { cursor: 'default', ':hover': { color: tokens.colorNeutralForeground3 } },
  statusLabel: { fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, whiteSpace: 'nowrap' },
  statusRow: { display: 'flex', alignItems: 'center', gap: '6px' },
  statusDot: { width: '8px', height: '8px', borderRadius: tokens.borderRadiusCircular, flexShrink: 0 },
  actions: { display: 'flex', gap: '2px' },
  pulse: { animationName: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.35 } }, animationDuration: '1.6s', animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' },
})

/** Per-row reload split-control: left-click reloads, right-click opens options. */
function ReloadAction({ slotIndex, isLoading, navUrl, rawProxy }: {
  slotIndex: number; isLoading: boolean; navUrl: string; rawProxy: string
}): JSX.Element {
  const [open, setOpen] = React.useState(false)
  const overlay = useCellOverlay()
  const change = (o: boolean): void => { setOpen(o); overlay(o) }
  return (
    <Menu open={open} onOpenChange={(_e, d) => change(d.open)}>
      <MenuTrigger disableButtonEnhancement>
        <Button appearance="subtle" size="small"
          title={isLoading ? 'Stop (right-click for more)' : 'Reload (right-click for more)'}
          icon={isLoading ? <Dismiss16Regular /> : <ArrowClockwise16Regular />}
          onPointerDown={(e) => { if (e.button === 0) e.preventDefault() }}
          onClick={() => window.panoptly.cell.reload(slotIndex, 'normal')}
          onContextMenu={(e) => { e.preventDefault(); change(true) }} />
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItem onClick={() => window.panoptly.cell.reload(slotIndex, 'normal')}>Reload</MenuItem>
          <MenuItem onClick={() => window.panoptly.cell.reload(slotIndex, 'hard')}>Hard reload (ignore cache)</MenuItem>
          <MenuDivider />
          <MenuItem onClick={() => window.panoptly.cell.reload(slotIndex, 'hard-clear-cookies')}>Hard reload + clear cookies</MenuItem>
          <MenuItem onClick={() => window.panoptly.cell.reload(slotIndex, 'clear-all')}>Clear all &amp; reload</MenuItem>
          <MenuDivider />
          <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, rawProxy, navUrl || 'about:blank', false)}>Relaunch — fresh session</MenuItem>
          <MenuItem onClick={() => window.panoptly.cell.launch(slotIndex, rawProxy, navUrl || 'about:blank', true)}>Relaunch — reuse session</MenuItem>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

const sortDirOf = (active: boolean, dir: SortDir): 'ascending' | 'descending' | undefined =>
  active ? (dir === 'asc' ? 'ascending' : 'descending') : undefined

export function ProxyTable(props: ProxyTableProps): JSX.Element {
  const styles = useStyles()
  const {
    rows, totalSlots, sortCol, sortDir, onSort, hoveredSlot, onHoverSlot, showProxyLabels,
    setLabelValues, setProxyValues, setUrlValues, scheduleVerify, commitProxy, commitUrl,
    urlEditing, setUrlEditing, onCloseCell,
  } = props

  if (totalSlots === 0) {
    return (
      <div className={styles.scroll} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: tokens.colorNeutralForeground4, fontSize: tokens.fontSizeBase200 }}>
        Set Rows and Cols in the toolbar to define your grid.
      </div>
    )
  }

  return (
    <div className={styles.scroll}>
      <Table className={styles.table} size="small" sortable aria-label="Proxy slots">
        <colgroup>
          <col style={{ width: '36px' }} />
          <col style={{ width: '22%' }} />
          <col style={{ width: '176px' }} />
          <col style={{ width: '112px' }} />
          <col style={{ width: '28%' }} />
          <col style={{ width: '80px' }} />
          <col style={{ width: '128px' }} />
        </colgroup>
        <TableHeader className={styles.header}>
          <TableRow>
            <TableHeaderCell className={styles.headerCell} sortDirection={sortDirOf(sortCol === '#', sortDir)} onClick={() => onSort('#')}>#</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell}>Proxy</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell}>IP / Geo</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell} sortDirection={sortDirOf(sortCol === 'proxyStatus', sortDir)} onClick={() => onSort('proxyStatus')}>Proxy Status</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell} sortDirection={sortDirOf(sortCol === 'url', sortDir)} onClick={() => onSort('url')}>URL</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell} sortDirection={sortDirOf(sortCol === 'browserStatus', sortDir)} onClick={() => onSort('browserStatus')}>Browser</TableHeaderCell>
            <TableHeaderCell className={styles.headerCell}>Actions</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const { i, live, muted, status, rawProxy, hasProxy, label, parsedProxy, verification: v, displayUrl } = row
            const proxyValid = parsedProxy?.valid ?? false
            const geoDisplay = v && !v.dead ? [v.ip, v.geo].filter(Boolean).join('  ') : '—'
            const proxyStatusLabel = !hasProxy ? 'No proxy'
              : v ? (v.dead ? getProxyErrorLabel(v) : 'Verified')
              : live ? 'Checking…' : '—'
            const failTooltip = hasProxy && v?.dead ? getProxyErrorMessage(v) : undefined
            const statusColor = !hasProxy ? tokens.colorNeutralForeground4
              : v?.dead ? tokens.colorStatusDangerForeground1
              : v ? tokens.colorStatusSuccessForeground1
              : live ? tokens.colorStatusWarningForeground1
              : tokens.colorNeutralForeground4
            const rawBrowser = live ? (status ?? 'idle') : 'empty'
            const dotColor = STATUS_TOKEN[rawBrowser] ?? STATUS_TOKEN.empty
            const browserLabel = rawBrowser === 'dead' ? 'error' : rawBrowser

            return (
              <TableRow
                key={i}
                className={mergeClasses(styles.row, hoveredSlot === i && styles.rowHovered)}
                onMouseEnter={() => onHoverSlot(i)}
                onMouseLeave={() => onHoverSlot(null)}
              >
                <TableCell className={styles.numCell}>{i}</TableCell>

                <TableCell>
                  <div className={styles.proxyCell}>
                    {showProxyLabels && (
                      <Input size="small" appearance="filled-darker" value={label} placeholder="Nickname…"
                        title="Optional label for this proxy — shown in the cell grid"
                        onChange={(_e, d) => setLabelValues((prev) => { const n = [...prev]; n[i] = d.value; return n })}
                        input={{ style: { fontSize: '10px', fontStyle: 'italic' } }} />
                    )}
                    <Tooltip
                      content={parsedProxy && !proxyValid ? 'Invalid proxy format — expected user:pass@host:port or host:port:user:pass' : ''}
                      relationship="description" visible={parsedProxy && !proxyValid ? undefined : false}
                    >
                      <Input size="small" appearance="filled-darker" value={rawProxy} placeholder="host:port…"
                        className={styles.mono}
                        onChange={(_e, d) => { setProxyValues((prev) => { const n = [...prev]; n[i] = d.value; return n }); scheduleVerify(i) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') commitProxy(i, rawProxy) }}
                        input={{ style: { fontSize: '10px', color: parsedProxy && !proxyValid ? tokens.colorStatusDangerForeground1 : undefined } }} />
                    </Tooltip>
                  </div>
                </TableCell>

                <TableCell>
                  <Tooltip content={v && !v.dead ? `IP: ${v.ip} · ${v.geo} — click to copy` : ''} relationship="label" visible={v && !v.dead ? undefined : false}>
                    <button
                      className={mergeClasses(styles.ipBtn, !(v && !v.dead) && styles.ipBtnStatic)}
                      onClick={() => v && !v.dead && navigator.clipboard.writeText(v.ip).catch(() => {})}
                    >{geoDisplay}</button>
                  </Tooltip>
                </TableCell>

                <TableCell>
                  <Tooltip content={failTooltip ?? ''} relationship="label" visible={failTooltip ? undefined : false}>
                    <span className={styles.statusLabel} style={{ color: statusColor }}>{proxyStatusLabel}</span>
                  </Tooltip>
                </TableCell>

                <TableCell>
                  <Input size="small" appearance="filled-darker" className={styles.mono}
                    value={urlEditing.has(i) ? urlEditing.get(i)! : displayUrl}
                    placeholder="https://…"
                    title={live ? 'Press Enter to navigate' : 'Press Enter to store URL'}
                    onChange={(_e, d) => setUrlEditing((prev) => new Map(prev).set(i, d.value))}
                    onFocus={() => setUrlEditing((prev) => new Map(prev).set(i, displayUrl))}
                    onBlur={() => {
                      const val = urlEditing.get(i)
                      setUrlEditing((prev) => { const m = new Map(prev); m.delete(i); return m })
                      if (val !== undefined) setUrlValues((prev) => { const n = [...prev]; n[i] = val; return n })
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        const val = urlEditing.get(i) ?? displayUrl
                        commitUrl(i, val)
                        setUrlEditing((prev) => { const m = new Map(prev); m.delete(i); return m })
                      }
                    }}
                    input={{ style: { fontSize: '10px' } }} />
                </TableCell>

                <TableCell>
                  <div className={styles.statusRow}>
                    <div className={mergeClasses(styles.statusDot, rawBrowser === 'loading' && styles.pulse)} style={{ backgroundColor: dotColor }} />
                    <span className={styles.statusLabel} style={{ color: rawBrowser === 'empty' ? tokens.colorNeutralForeground4 : dotColor }}>{browserLabel}</span>
                  </div>
                </TableCell>

                <TableCell>
                  <div className={styles.actions}>
                    {live ? (
                      <>
                        <Tooltip content="Back" relationship="label">
                          <Button appearance="subtle" size="small" icon={<ChevronLeft16Regular />} onClick={() => window.panoptly.cell.navigateBack(i)} />
                        </Tooltip>
                        <Tooltip content="Forward" relationship="label">
                          <Button appearance="subtle" size="small" icon={<ChevronRight16Regular />} onClick={() => window.panoptly.cell.navigateForward(i)} />
                        </Tooltip>
                        <ReloadAction slotIndex={i} isLoading={status === 'loading'} navUrl={displayUrl} rawProxy={rawProxy} />
                        <Tooltip content={muted ? 'Unmute this cell' : 'Mute this cell'} relationship="label">
                          <Button appearance="subtle" size="small"
                            icon={muted ? <SpeakerMute16Regular /> : <Speaker216Regular />}
                            onClick={() => window.panoptly.cell.setMuted(i, !muted)} />
                        </Tooltip>
                        <Tooltip content="Close cell" relationship="label">
                          <Button appearance="subtle" size="small" icon={<Dismiss16Regular />} onClick={() => onCloseCell(i)} />
                        </Tooltip>
                      </>
                    ) : (
                      <Button size="small" icon={<Add16Regular />}
                        onClick={() => window.panoptly.cell.launch(i, rawProxy, displayUrl || 'about:blank')}>
                        Launch
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
