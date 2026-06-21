import * as React from 'react'
import {
  makeStyles,
  mergeClasses,
  tokens,
  Button,
  ToggleButton,
  Tooltip,
  Text,
  Badge,
  Input,
  Textarea,
  SpinButton,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuItemCheckbox,
  MenuItemRadio,
  MenuDivider,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  type SpinButtonOnChangeData,
} from '@fluentui/react-components'
import {
  Rocket20Regular,
  Subtract16Regular,
  Maximize16Regular,
  SquareMultiple16Regular,
  Dismiss16Regular,
  ChevronDown16Regular,
  FullScreenMaximize16Regular,
  Grid20Regular,
  Globe20Regular,
  AppsList20Regular,
  Checkmark16Regular,
  WeatherMoon16Regular,
  WeatherSunny16Regular,
  Phone20Regular,
  Desktop20Regular,
  Settings20Regular,
  ArrowClockwise20Regular,
  PlugConnected20Regular,
  CheckmarkCircle20Regular,
  Cursor20Regular,
  ArrowLeft20Regular,
  ArrowRight20Regular,
  Speaker220Regular,
  SpeakerMute20Regular,
  Gauge20Regular,
} from '@fluentui/react-icons'
import { CHROME_HEIGHT, TOOLBAR_ROW_HEIGHT } from '../../../shared/constants'
import { VIEWPORT_PRESETS, clampViewportWidth } from '../../../shared/emulation'
import { LOCATIONS, findLocation } from '../../../shared/locations'
import { WorkspacesMenu } from './WorkspacesMenu'
import { GRID_PRESETS, gridShortcut } from '../lib/gridPresets'
import { EXPORT_PRESETS } from '../../../shared/workspaceExport'
import { ProxyPoolBar } from '../config/ProxyPoolBar'
import { gridForCount, parseLines } from '../lib/launchPlan'
import type { ExportFormat } from '../ConfigPanel'
import type { ThemeMode } from '../theme/theme'
import type { EmulationMode } from '../../../shared/types'

export type MenuId = 'file' | 'edit' | 'grid' | 'view' | 'help'

export interface AppShellProps {
  // Grid size
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
  onResetGridLayout: () => void
  // Launch bar (URL-first; proxies optional, one per line)
  proxyText: string
  launchUrl: string
  onProxyTextChange: (v: string) => void
  onLaunchUrlChange: (v: string) => void
  quickLaunch: () => void
  onOpenUrlList: () => void
  // Config panel (the "Advanced" per-cell table)
  panelOpen: boolean
  togglePanel: () => void
  // View toggles
  showProxyLabels: boolean
  onToggleProxyLabels: () => void
  chromeVisible: boolean
  onToggleChrome: () => void
  /** Optional config-table columns for the View ▸ Table toggle list. */
  columnToggles: { id: string; label: string; visible: boolean }[]
  onToggleColumn: (id: string) => void
  onResetTableColumns: () => void
  throttleInactive: boolean
  onToggleThrottle: () => void
  // Bulk cluster (#23) — always-visible Mute-all + Throttle for the big-grid workflow
  anyMuted: boolean
  onToggleMuteAll: () => void
  // Mirror / Co-pilot mode (Phase M)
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
  // Window
  isMaximized: boolean
  // Status + stats
  stats: { cpuPercent: number; ramMb: number }
  statusCounts: { live: number; loading: number; dead: number; crashed: number; proxyDead: number }
  // Menu bar (controlled — App keeps state so it can hide native cells)
  openMenu: MenuId | null
  onMenuOpenChange: (id: MenuId, open: boolean) => void
  switchMenu: (id: MenuId) => void
  /** Hide native cells while any row-2 popover/menu is open (avoids occlusion). */
  onOverlayOpenChange: (open: boolean) => void
  // Actions
  handleExport: (format: ExportFormat) => void
  openSettings: () => void
  onNewSession: () => void
  // Theme
  themeMode: ThemeMode
  onToggleTheme: () => void
}

const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

const useStyles = makeStyles({
  chrome: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    display: 'flex',
    flexDirection: 'column',
    height: `${CHROME_HEIGHT}px`,
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    height: `${TOOLBAR_ROW_HEIGHT}px`,
    flexShrink: 0,
  },
  rowTwo: {
    gap: '6px',
    paddingLeft: '8px',
    paddingRight: '8px',
    borderTop: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  logo: {
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalS,
    fontWeight: tokens.fontWeightBold,
    fontSize: tokens.fontSizeBase300, // #53 — Fluent ramp (14px), not an orphan 13px
    letterSpacing: '-0.01em',
    userSelect: 'none',
  },
  logoAccent: { color: tokens.colorBrandForeground1 },
  menuBar: { display: 'flex', alignItems: 'center', height: '100%' },
  menuTrigger: {
    height: '100%',
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    border: 'none',
    background: 'transparent',
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase300,
    fontFamily: tokens.fontFamilyBase,
    cursor: 'pointer',
    outlineStyle: 'none',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '-2px',
    },
  },
  menuTriggerActive: {
    backgroundColor: tokens.colorNeutralBackground1Selected,
    color: tokens.colorNeutralForeground1,
  },
  spacer: { flex: 1, minWidth: 0 },
  statusRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    flexShrink: 0,
    marginRight: tokens.spacingHorizontalS,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: '2px',
    flexShrink: 0,
    marginRight: tokens.spacingHorizontalS,
  },
  stats: {
    color: tokens.colorNeutralForeground3,
    fontVariantNumeric: 'tabular-nums',
    userSelect: 'none',
    flexShrink: 0,
    marginLeft: tokens.spacingHorizontalS,
    marginRight: tokens.spacingHorizontalM,
    whiteSpace: 'nowrap',
  },
  captionGroup: {
    display: 'flex',
    alignSelf: 'stretch',
    flexShrink: 0,
    borderLeft: `1px solid ${tokens.colorNeutralStroke3}`,
  },
  captionBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '46px',
    height: '100%',
    border: 'none',
    background: 'transparent',
    color: tokens.colorNeutralForeground3,
    cursor: 'pointer',
    outlineStyle: 'none',
    ':hover': {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      color: tokens.colorNeutralForeground1,
    },
    ':focus-visible': {
      outline: `2px solid ${tokens.colorStrokeFocus2}`,
      outlineOffset: '-2px',
    },
  },
  captionClose: {
    ':hover': {
      backgroundColor: tokens.colorStatusDangerBackground3,
      color: tokens.colorNeutralForegroundOnBrand,
    },
  },
  label: {
    color: tokens.colorNeutralForeground3,
    userSelect: 'none',
    flexShrink: 0,
    fontSize: tokens.fontSizeBase200,
  },
  spin: { width: '64px', minWidth: '64px' },
  divider: {
    width: '1px',
    height: '16px',
    backgroundColor: tokens.colorNeutralStroke2,
    flexShrink: 0,
    marginLeft: '2px',
    marginRight: '2px',
  },
  urlInput: { flex: 1, minWidth: '160px' },
  gridPop: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: '240px' },
  gridPopRow: { display: 'flex', alignItems: 'center', gap: '6px' },
  presetCol: { display: 'flex', flexDirection: 'column' },
  // #47 — gap enforces a minimum space so the description never collides with
  // the size tag on the longest preset rows (space-between can collapse to 0).
  presetBtn: { justifyContent: 'space-between', gap: tokens.spacingHorizontalM, fontWeight: tokens.fontWeightRegular },
  proxyPop: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS, minWidth: '340px' },
  proxyTextarea: { width: '100%', minWidth: '320px', maxWidth: '80vw' },
  popHint: { color: tokens.colorNeutralForeground3, lineHeight: tokens.lineHeightBase200 },
  launchGroup: { display: 'flex', alignItems: 'center', gap: '1px' },
})

/** Keyboard-cap helper shown as MenuItem secondary content. */
function MenuBarButton({
  id,
  label,
  styles,
  openMenu,
  onMenuOpenChange,
  switchMenu,
  children,
}: {
  id: MenuId
  label: string
  styles: ReturnType<typeof useStyles>
  openMenu: MenuId | null
  onMenuOpenChange: (id: MenuId, open: boolean) => void
  switchMenu: (id: MenuId) => void
  children: React.ReactNode
}): JSX.Element {
  return (
    <Menu open={openMenu === id} onOpenChange={(_e, d) => onMenuOpenChange(id, d.open)}>
      <MenuTrigger disableButtonEnhancement>
        <button
          className={mergeClasses(
            styles.menuTrigger,
            openMenu === id && styles.menuTriggerActive,
          )}
          style={noDrag}
          onMouseEnter={() => switchMenu(id)}
        >
          {label}
        </button>
      </MenuTrigger>
      <MenuPopover>{children}</MenuPopover>
    </Menu>
  )
}

/**
 * Viewport-width picker (M12). Renders cells at a target width and scales the
 * page to fit — Auto, a few desktop presets, or a custom width. A primary-tinted
 * trigger shows the active width so a non-default viewport is obvious.
 */
function ViewportPicker({
  viewportWidth,
  onChange,
}: {
  viewportWidth: number
  onChange: (width: number) => void
}): JSX.Element {
  const [custom, setCustom] = React.useState('')
  const active = viewportWidth > 0
  const applyCustom = (): void => {
    const w = clampViewportWidth(Number(custom))
    if (w > 0) onChange(w)
    setCustom('')
  }
  return (
    <Menu
      checkedValues={{ vp: [String(viewportWidth)] }}
      onCheckedValueChange={(_e, d) => onChange(Number(d.checkedItems[0] ?? 0))}
    >
      <MenuTrigger disableButtonEnhancement>
        <Tooltip
          content="Viewport — render cells at a target width, scaled to fit (Auto = cell width)"
          relationship="label"
        >
          <Button size="small" appearance={active ? 'primary' : 'subtle'} style={{ minWidth: '52px' }}>
            {active ? `${viewportWidth}px` : 'Auto'}
          </Button>
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList>
          <MenuItemRadio name="vp" value="0">Auto — fit cell</MenuItemRadio>
          {VIEWPORT_PRESETS.map((w) => (
            <MenuItemRadio key={w} name="vp" value={String(w)}>{w}px desktop</MenuItemRadio>
          ))}
          <MenuDivider />
          <div
            style={{ display: 'flex', gap: '6px', padding: '4px 10px', alignItems: 'center' }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <Input
              size="small"
              type="number"
              placeholder="Custom"
              value={custom}
              onChange={(_e, d) => setCustom(d.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') applyCustom() }}
              style={{ width: '92px' }}
            />
            <Button size="small" appearance="subtle" disabled={!custom.trim()} onClick={applyCustom}>Set</Button>
          </div>
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

/**
 * Location picker (M8). Spoofs every cell's browser geolocation + Accept-Language
 * to a built-in city so the grid "appears" elsewhere (IP geo still follows the
 * proxy). Global override; null = off.
 */
function LocationPicker({
  locationId,
  onChange,
}: {
  locationId: string | null
  onChange: (id: string | null) => void
}): JSX.Element {
  const active = findLocation(locationId)
  return (
    <Menu
      checkedValues={{ loc: [locationId ?? 'off'] }}
      onCheckedValueChange={(_e, d) => {
        const v = d.checkedItems[0] ?? 'off'
        onChange(v === 'off' ? null : v)
      }}
    >
      <MenuTrigger disableButtonEnhancement>
        <Tooltip
          content="Location — spoof browser geolocation + locale (IP geo still follows the proxy)"
          relationship="label"
        >
          <Button
            size="small"
            appearance={active ? 'primary' : 'subtle'}
            icon={<Globe20Regular />}
          >
            {active ? active.label.split(',')[0] : 'Location'}
          </Button>
        </Tooltip>
      </MenuTrigger>
      <MenuPopover>
        <MenuList style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          <MenuItemRadio name="loc" value="off">Off (real location)</MenuItemRadio>
          <MenuDivider />
          {LOCATIONS.map((l) => (
            <MenuItemRadio key={l.id} name="loc" value={l.id}>{l.label}</MenuItemRadio>
          ))}
        </MenuList>
      </MenuPopover>
    </Menu>
  )
}

export function AppShell(props: AppShellProps): JSX.Element {
  const styles = useStyles()
  const {
    rows,
    cols,
    setGridSize,
    onResetGridLayout,
    proxyText,
    launchUrl,
    onProxyTextChange,
    onLaunchUrlChange,
    quickLaunch,
    onOpenUrlList,
    panelOpen,
    togglePanel,
    showProxyLabels,
    onToggleProxyLabels,
    chromeVisible,
    onToggleChrome,
    columnToggles,
    onToggleColumn,
    onResetTableColumns,
    throttleInactive,
    onToggleThrottle,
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
    stats,
    statusCounts,
    openMenu,
    onMenuOpenChange,
    switchMenu,
    onOverlayOpenChange,
    handleExport,
    openSettings,
    onNewSession,
    themeMode,
    onToggleTheme,
  } = props

  const onRows = (_e: unknown, d: SpinButtonOnChangeData): void => {
    const v = d.value ?? parseInt(d.displayValue ?? '', 10)
    if (Number.isFinite(v)) setGridSize(v as number, cols)
  }
  const onCols = (_e: unknown, d: SpinButtonOnChangeData): void => {
    const v = d.value ?? parseInt(d.displayValue ?? '', 10)
    if (Number.isFinite(v)) setGridSize(rows, v as number)
  }
  const tabs = rows * cols
  // "Tabs" is the cell count; changing it snaps to a near-square grid.
  // gridForCount rounds *up* to the nearest near-square total, so naively
  // stepping the count down by 1 often maps back to the same grid (e.g. 6→5
  // is still 2×3 = 6) and looks like the down-arrow does nothing. When the
  // user steps down, keep shrinking the request until the grid total actually
  // decreases; stepping up always grows, so it needs no nudge.
  const onTabs = (_e: unknown, d: SpinButtonOnChangeData): void => {
    const parsed = d.value ?? parseInt(d.displayValue ?? '', 10)
    if (!Number.isFinite(parsed)) return
    let v = Math.max(1, parsed as number)
    let g = gridForCount(v)
    if (v < tabs) {
      while (v > 1 && g.rows * g.cols >= tabs) {
        v -= 1
        g = gridForCount(v)
      }
    }
    setGridSize(g.rows, g.cols)
  }
  const proxyCount = parseLines(proxyText).length

  return (
    <div className={styles.chrome} style={drag} data-testid="toolbar">
      {/* ── ROW 1: identity · menus · status · stats · window controls ── */}
      <div className={styles.row}>
        <div className={styles.menuBar} style={noDrag}>
          <span className={styles.logo}>
            <span className={styles.logoAccent}>Pan</span>optly
          </span>

          <MenuBarButton id="file" label="File" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem onClick={onNewSession}>New session…</MenuItem>
              <MenuDivider />
              {/* A — Session / Pools / Workspaces are one "Workspace" concept now. */}
              <MenuItem secondaryContent="Ctrl+S" onClick={() => window.panoptly.session.save()}>Save Workspace</MenuItem>
              <MenuItem secondaryContent="Ctrl+O" onClick={() => window.panoptly.session.load()}>Open Workspace…</MenuItem>
              <Menu>
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem>Export / Share Workspace</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    {EXPORT_PRESETS.map((p) => (
                      <MenuItem
                        key={p.id}
                        secondaryContent={p.description}
                        onClick={() => window.panoptly.session.exportWorkspace(p.id)}
                      >
                        {p.label}
                      </MenuItem>
                    ))}
                  </MenuList>
                </MenuPopover>
              </Menu>
              <WorkspacesMenu />
              <MenuDivider />
              <Menu>
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem>Export</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    <MenuItem onClick={() => handleExport('csv-all')}>Export CSV (all rows)</MenuItem>
                    <MenuItem onClick={() => handleExport('csv-live')}>Export CSV (live only)</MenuItem>
                    <MenuItem onClick={() => handleExport('tsv-all')}>Export TSV (all rows)</MenuItem>
                    <MenuItem onClick={() => handleExport('json-all')}>Export JSON (all rows)</MenuItem>
                    <MenuDivider />
                    <MenuItem secondaryContent="Ctrl+Shift+I" onClick={() => handleExport('copy-ips')}>Copy IPs to clipboard</MenuItem>
                    <MenuItem onClick={() => handleExport('copy-tsv')}>Copy as TSV</MenuItem>
                  </MenuList>
                </MenuPopover>
              </Menu>
              <MenuDivider />
              <MenuItem onClick={() => window.panoptly.window.close()}>Quit</MenuItem>
            </MenuList>
          </MenuBarButton>

          <MenuBarButton id="edit" label="Edit" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem secondaryContent="Ctrl+," onClick={openSettings}>Settings…</MenuItem>
            </MenuList>
          </MenuBarButton>

          <MenuBarButton id="grid" label="Grid" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem secondaryContent="Ctrl+Shift+E" onClick={() => window.panoptly.verifyAll()}>Verify All Proxies</MenuItem>
              <MenuItem secondaryContent="Ctrl+Shift+R" onClick={() => window.panoptly.reloadAll('normal')}>Reload All Cells</MenuItem>
              <MenuItem onClick={() => window.panoptly.reloadAll('hard')}>Hard Reload All</MenuItem>
              <MenuDivider />
              <MenuItem secondaryContent="Ctrl+1" onClick={() => setGridSize(1, 1)}>1×1 Grid</MenuItem>
              <MenuItem secondaryContent="Ctrl+2" onClick={() => setGridSize(2, 3)}>2×3 Grid (default)</MenuItem>
              <MenuItem secondaryContent="Ctrl+3" onClick={() => setGridSize(3, 4)}>3×4 Grid</MenuItem>
              <MenuItem secondaryContent="Ctrl+6" onClick={() => setGridSize(5, 6)}>5×6 Grid (bulk)</MenuItem>
              <MenuDivider />
              <MenuItem onClick={onResetGridLayout}>Reset grid layout</MenuItem>
            </MenuList>
          </MenuBarButton>

          <MenuBarButton id="view" label="View" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              {/* #48 — reserve the check gutter on every toggle (opacity, not a
                  conditional icon) so checked + unchecked labels stay aligned. */}
              <MenuItem icon={<Checkmark16Regular style={{ opacity: showProxyLabels ? 1 : 0 }} />} onClick={onToggleProxyLabels}>Proxy Labels</MenuItem>
              <MenuItem icon={<Checkmark16Regular style={{ opacity: chromeVisible ? 1 : 0 }} />} onClick={onToggleChrome}>Cell Browser Bars</MenuItem>
              <MenuItem icon={<Checkmark16Regular style={{ opacity: throttleInactive ? 1 : 0 }} />} onClick={onToggleThrottle}>Throttle inactive cells</MenuItem>
              <Menu
                checkedValues={{ cols: columnToggles.filter((c) => c.visible).map((c) => c.id) }}
                onCheckedValueChange={(_e, d) => {
                  const now = new Set(d.checkedItems)
                  for (const c of columnToggles) {
                    if (c.visible !== now.has(c.id)) onToggleColumn(c.id)
                  }
                }}
              >
                <MenuTrigger disableButtonEnhancement>
                  <MenuItem>Table columns</MenuItem>
                </MenuTrigger>
                <MenuPopover>
                  <MenuList>
                    {columnToggles.map((c) => (
                      <MenuItemCheckbox key={c.id} name="cols" value={c.id}>{c.label}</MenuItemCheckbox>
                    ))}
                    <MenuDivider />
                    <MenuItem onClick={onResetTableColumns}>Reset table columns (width · order · visibility)</MenuItem>
                  </MenuList>
                </MenuPopover>
              </Menu>
              <MenuDivider />
              <MenuItem
                icon={themeMode === 'light' ? <WeatherMoon16Regular /> : <WeatherSunny16Regular />}
                onClick={onToggleTheme}
              >
                {themeMode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
              </MenuItem>
              <MenuItem onClick={() => window.panoptly.window.toggleFullScreen()}>Toggle Fullscreen</MenuItem>
            </MenuList>
          </MenuBarButton>

          <MenuBarButton id="help" label="Help" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem secondaryContent="F1" onClick={() => window.panoptly.openHelp()}>User Guide</MenuItem>
            </MenuList>
          </MenuBarButton>
        </div>

        <div className={styles.spacer} />

        {statusCounts.live + statusCounts.loading + statusCounts.dead + statusCounts.crashed + statusCounts.proxyDead > 0 && (
          <div className={styles.statusRow} style={noDrag}>
            {statusCounts.live > 0 && (
              <Tooltip content={`${statusCounts.live} cell(s) fully loaded and running`} relationship="label">
                <Badge appearance="tint" color="success" size="small">{statusCounts.live} live</Badge>
              </Tooltip>
            )}
            {statusCounts.loading > 0 && (
              <Tooltip content={`${statusCounts.loading} cell(s) currently loading`} relationship="label">
                <Badge appearance="tint" color="warning" size="small">{statusCounts.loading} loading</Badge>
              </Tooltip>
            )}
            {statusCounts.dead > 0 && (
              <Tooltip content={`${statusCounts.dead} cell(s) failed to load`} relationship="label">
                <Badge appearance="tint" color="danger" size="small">{statusCounts.dead} dead</Badge>
              </Tooltip>
            )}
            {/* M4 — a crashed renderer can't recover with Reload; headline it as a
                strong (filled) danger badge so it isn't lost in a large batch. */}
            {statusCounts.crashed > 0 && (
              <Tooltip content={`${statusCounts.crashed} cell(s) whose renderer crashed — relaunch to recover`} relationship="label">
                <Badge appearance="filled" color="danger" size="small">{statusCounts.crashed} crashed</Badge>
              </Tooltip>
            )}
            {/* #14 — proxy-health is its own headline signal, separate from browser-load. */}
            {statusCounts.proxyDead > 0 && (
              <Tooltip content={`${statusCounts.proxyDead} cell(s) running through a dead/unreachable proxy`} relationship="label">
                <Badge appearance="filled" color="danger" size="small">{statusCounts.proxyDead} proxy-dead</Badge>
              </Tooltip>
            )}
          </div>
        )}

        {/* #23 — compact, always-visible bulk cluster for the 20–30-cell
            workflow: Mute-all and Throttle, surfaced next to CPU/RAM instead of
            buried in the Advanced table / View menu. Shown once cells are live. */}
        {liveCount > 0 && (
          <div className={styles.actions} style={noDrag}>
            <Tooltip content={anyMuted ? 'Unmute all cells' : 'Mute all cells'} relationship="label">
              <ToggleButton
                size="small"
                appearance="subtle"
                checked={anyMuted}
                icon={anyMuted ? <SpeakerMute20Regular /> : <Speaker220Regular />}
                onClick={onToggleMuteAll}
                aria-label={anyMuted ? 'Unmute all cells' : 'Mute all cells'}
              />
            </Tooltip>
            <Tooltip
              content={throttleInactive ? 'Throttling inactive cells — click to stop' : 'Throttle inactive cells (save CPU/GPU)'}
              relationship="label"
            >
              <ToggleButton
                size="small"
                appearance="subtle"
                checked={throttleInactive}
                icon={<Gauge20Regular />}
                onClick={onToggleThrottle}
                aria-label="Throttle inactive cells"
              />
            </Tooltip>
            <div className={styles.divider} />
          </div>
        )}

        <Tooltip content="Panoptly process CPU and RAM (all active cells)" relationship="label">
          <Text className={styles.stats} size={200} style={noDrag}>
            CPU {stats.cpuPercent.toFixed(1)}% · RAM {stats.ramMb.toFixed(0)}MB
          </Text>
        </Tooltip>

        {/* Primary actions — always visible. #39 — grouped with dividers
            (mirror ∣ emulation ∣ batch ∣ settings) so the same-weight glyphs
            read as distinct clusters rather than one undifferentiated run. */}
        <div className={styles.actions} style={noDrag}>
          <Tooltip
            content={
              mirrorEnabled
                ? `Mirror mode on — leader: cell ${mirrorLeaderSlot !== null ? mirrorLeaderSlot + 1 : '—'}. Click to exit.`
                : liveCount < 2
                  ? 'Mirror / Co-pilot mode — needs at least 2 live cells'
                  : 'Mirror / Co-pilot mode — one cursor drives every cell'
            }
            relationship="label"
          >
            <ToggleButton
              size="small"
              appearance="subtle"
              checked={mirrorEnabled}
              disabled={!mirrorEnabled && liveCount < 2}
              icon={<Cursor20Regular />}
              onClick={onToggleMirror}
              aria-label="Mirror / Co-pilot mode"
            />
          </Tooltip>
          {mirrorEnabled && (
            <>
              <Tooltip content="Back — all cells" relationship="label">
                <Button size="small" appearance="subtle" icon={<ArrowLeft20Regular />} onClick={() => onMirrorNav('back')} aria-label="Mirror back to all cells" />
              </Tooltip>
              <Tooltip content="Forward — all cells" relationship="label">
                <Button size="small" appearance="subtle" icon={<ArrowRight20Regular />} onClick={() => onMirrorNav('forward')} aria-label="Mirror forward to all cells" />
              </Tooltip>
            </>
          )}
          <div className={styles.divider} />
          <Tooltip content={emulationMode === 'mobile' ? 'Forcing mobile — click to clear' : 'Force mobile rendering'} relationship="label">
            <ToggleButton size="small" appearance="subtle" checked={emulationMode === 'mobile'} icon={<Phone20Regular />}
              onClick={() => onSetEmulationMode(emulationMode === 'mobile' ? 'off' : 'mobile')} aria-label="Force mobile rendering" />
          </Tooltip>
          <Tooltip content={emulationMode === 'desktop' ? 'Forcing desktop — click to clear' : 'Force desktop rendering'} relationship="label">
            <ToggleButton size="small" appearance="subtle" checked={emulationMode === 'desktop'} icon={<Desktop20Regular />}
              onClick={() => onSetEmulationMode(emulationMode === 'desktop' ? 'off' : 'desktop')} aria-label="Force desktop rendering" />
          </Tooltip>
          <ViewportPicker viewportWidth={viewportWidth} onChange={onSetViewportWidth} />
          <LocationPicker locationId={locationId} onChange={onSetLocation} />
          <div className={styles.divider} />
          <Tooltip content="Verify all proxies (Ctrl+Shift+E)" relationship="label">
            <Button size="small" appearance="subtle" icon={<CheckmarkCircle20Regular />} onClick={() => window.panoptly.verifyAll()} aria-label="Verify all proxies" />
          </Tooltip>
          <Tooltip content="Reload all cells" relationship="label">
            <Button size="small" appearance="subtle" icon={<ArrowClockwise20Regular />} onClick={() => window.panoptly.reloadAll('normal')} aria-label="Reload all cells" />
          </Tooltip>
          <div className={styles.divider} />
          <Tooltip content="Settings (Ctrl+,)" relationship="label">
            <Button size="small" appearance="subtle" icon={<Settings20Regular />} onClick={openSettings} aria-label="Settings" />
          </Tooltip>
        </div>

        <div className={styles.captionGroup} style={noDrag}>
          <button className={styles.captionBtn} title="Full screen" onClick={() => window.panoptly.window.toggleFullScreen()}>
            <FullScreenMaximize16Regular />
          </button>
          <button className={styles.captionBtn} title="Minimize" onClick={() => window.panoptly.window.minimize()}>
            <Subtract16Regular />
          </button>
          <button className={styles.captionBtn} title={isMaximized ? 'Restore' : 'Maximize'} onClick={() => window.panoptly.window.maximize()}>
            {isMaximized ? <SquareMultiple16Regular /> : <Maximize16Regular />}
          </button>
          <button className={mergeClasses(styles.captionBtn, styles.captionClose)} title="Close" onClick={() => window.panoptly.window.close()}>
            <Dismiss16Regular />
          </button>
        </div>
      </div>

      {/* ── ROW 2: URL-first launch · tabs · proxies · advanced ── */}
      <div className={mergeClasses(styles.row, styles.rowTwo)} style={noDrag}>
        {/* URL — the hero input */}
        <Input
          className={styles.urlInput}
          size="small"
          placeholder="URL — e.g. example.com"
          aria-label="Launch URL (broadcast to every cell)"
          value={launchUrl}
          onChange={(_e, d) => onLaunchUrlChange(d.value)}
          onKeyDown={(e) => e.key === 'Enter' && quickLaunch()}
        />

        {/* #41 — single grid source of truth. The cell-count ("Tabs") spinner
            and the R×C controls were two parallel models in the toolbar with no
            visible link; fold them into one popover so "Tabs N = R×C" is always
            explicit, and the toolbar shows just the R×C button. */}
        <Popover withArrow trapFocus onOpenChange={(_e, d) => onOverlayOpenChange(d.open)}>
          <PopoverTrigger disableButtonEnhancement>
            <Tooltip content="Grid layout — cell count, rows × cols, and presets" relationship="label">
              <Button size="small" appearance="subtle" icon={<Grid20Regular />}>{rows}×{cols}</Button>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface>
            <div className={styles.gridPop}>
              <div className={styles.gridPopRow}>
                <Text className={styles.label}>Tabs</Text>
                <SpinButton className={styles.spin} size="small" min={1} max={600} value={tabs} displayValue={String(tabs)} onChange={onTabs} aria-label="Total cells (tabs)" />
                <Text className={styles.label}>= {rows}×{cols} grid</Text>
              </div>
              <div className={styles.gridPopRow}>
                <Text className={styles.label}>Rows</Text>
                <SpinButton className={styles.spin} size="small" min={1} max={20} value={rows} displayValue={String(rows)} onChange={onRows} aria-label="Grid rows" />
                <Text className={styles.label}>Cols</Text>
                <SpinButton className={styles.spin} size="small" min={1} max={30} value={cols} displayValue={String(cols)} onChange={onCols} aria-label="Grid columns" />
              </div>
              <div className={styles.presetCol}>
                {GRID_PRESETS.map((p) => {
                  // #25 — mirror the Grid-menu accelerator onto the preset so the
                  // shortcut is discoverable from the popover, not just the menu.
                  const sc = gridShortcut(p.rows, p.cols)
                  const right = [p.tag, sc].filter(Boolean).join(' · ') || `${p.rows}×${p.cols}`
                  return (
                    <Button
                      key={p.label}
                      className={styles.presetBtn}
                      size="small"
                      appearance="subtle"
                      onClick={() => setGridSize(p.rows, p.cols)}
                    >
                      {p.label} — {p.description}
                      <Text className={styles.label}>{right}</Text>
                    </Button>
                  )
                })}
              </div>
            </div>
          </PopoverSurface>
        </Popover>

        {/* Quick proxies — optional, one per line. #5/#18 — the same pool
            Save/Load/Import/Export/Test controls as the Advanced table now live
            here too, so the quick path can save + pre-test a vetted set without
            opening Advanced. */}
        <Popover withArrow trapFocus onOpenChange={(_e, d) => onOverlayOpenChange(d.open)}>
          <PopoverTrigger disableButtonEnhancement>
            <Tooltip content="Quick proxies — paste, save/load a pool, or test (optional)" relationship="label">
              <Button size="small" appearance="subtle" icon={<PlugConnected20Regular />}>
                {proxyCount > 0 ? `${proxyCount} ${proxyCount === 1 ? 'proxy' : 'proxies'}` : 'Proxies'}
              </Button>
            </Tooltip>
          </PopoverTrigger>
          <PopoverSurface>
            <div className={styles.proxyPop}>
              <Text className={styles.label}>Quick proxies</Text>
              <Textarea
                className={styles.proxyTextarea}
                value={proxyText}
                aria-label="Quick proxy list (one per line)"
                placeholder={'one proxy per line (optional)\nuser:pass@host:port'}
                onChange={(_e, d) => onProxyTextChange(d.value)}
                textarea={{ rows: 5, style: { fontFamily: tokens.fontFamilyMonospace } }}
                resize="both"
              />
              <Text size={200} className={styles.popHint}>
                Optional. Paired to cells in order — a single proxy applies to all.
              </Text>
              <ProxyPoolBar text={proxyText} onText={onProxyTextChange} />
            </div>
          </PopoverSurface>
        </Popover>

        {/* Launch (primary) + overflow for "open a list of URLs".
            #7 — only one primary "launch everything" control at a time: while
            the Advanced table is open, its "Launch / Navigate All" owns the
            action, so the toolbar Launch is hidden to avoid two blue buttons
            with near-identical names (and the wrong-click data-source trap). */}
        {!panelOpen && (
          <div className={styles.launchGroup}>
            <Tooltip content={`Launch / navigate all ${tabs} cells from the URL (and any proxies)`} relationship="label">
              <Button appearance="primary" size="small" icon={<Rocket20Regular />} onClick={quickLaunch} data-testid="launch-button" aria-label="Launch all cells from the URL bar">
                Launch
              </Button>
            </Tooltip>
            <Menu positioning="below-end" onOpenChange={(_e, d) => onOverlayOpenChange(d.open)}>
              <MenuTrigger disableButtonEnhancement>
                <Tooltip content="More launch options" relationship="label">
                  <Button appearance="primary" size="small" icon={<ChevronDown16Regular />} aria-label="More launch options" />
                </Tooltip>
              </MenuTrigger>
              <MenuPopover>
                <MenuList>
                  <MenuItem onClick={onOpenUrlList}>Open a list of URLs…</MenuItem>
                </MenuList>
              </MenuPopover>
            </Menu>
          </div>
        )}

        <div className={styles.divider} />

        {/* Advanced — the per-cell config table */}
        <Tooltip content={panelOpen ? 'Hide the advanced table' : 'Advanced per-cell setup (proxies, URLs, labels)'} relationship="label">
          <ToggleButton
            size="small"
            checked={panelOpen}
            appearance="subtle"
            icon={<AppsList20Regular />}
            onClick={togglePanel}
          >
            Advanced
          </ToggleButton>
        </Tooltip>
      </div>
    </div>
  )
}
