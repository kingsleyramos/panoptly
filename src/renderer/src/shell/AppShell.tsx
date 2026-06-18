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
  SpinButton,
  Menu,
  MenuTrigger,
  MenuPopover,
  MenuList,
  MenuItem,
  MenuDivider,
  type SpinButtonOnChangeData,
} from '@fluentui/react-components'
import {
  Rocket20Regular,
  Subtract16Regular,
  Maximize16Regular,
  SquareMultiple16Regular,
  Dismiss16Regular,
  FullScreenMaximize16Regular,
  Grid20Regular,
  AppsList20Regular,
  Checkmark16Regular,
  WeatherMoon16Regular,
  WeatherSunny16Regular,
} from '@fluentui/react-icons'
import { CHROME_HEIGHT, TOOLBAR_ROW_HEIGHT } from '../../../shared/constants'
import { GRID_PRESETS } from '../lib/gridPresets'
import type { ExportFormat } from '../ConfigPanel'
import type { ThemeMode } from '../theme/theme'

export type MenuId = 'file' | 'edit' | 'grid' | 'view' | 'help'

export interface AppShellProps {
  // Grid size
  rows: number
  cols: number
  setGridSize: (rows: number, cols: number) => void
  // Quick launch
  proxyLine: string
  launchUrl: string
  onProxyLineChange: (v: string) => void
  onLaunchUrlChange: (v: string) => void
  quickLaunch: () => void
  // Config panel
  panelOpen: boolean
  togglePanel: () => void
  // View toggles
  showProxyLabels: boolean
  onToggleProxyLabels: () => void
  chromeVisible: boolean
  onToggleChrome: () => void
  // Window
  isMaximized: boolean
  // Status + stats
  stats: { cpuPercent: number; ramMb: number }
  statusCounts: { live: number; loading: number; dead: number }
  // Menu bar (controlled — App keeps state so it can hide native cells)
  openMenu: MenuId | null
  onMenuOpenChange: (id: MenuId, open: boolean) => void
  switchMenu: (id: MenuId) => void
  onPresetsOpenChange: (open: boolean) => void
  // Actions
  handleExport: (format: ExportFormat) => void
  openSettings: () => void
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
    fontSize: '13px',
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
    ':hover': { backgroundColor: '#c42b1c', color: '#ffffff' },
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
  quickLaunch: { display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 },
  proxyInput: { flex: 1, minWidth: 0 },
  urlInput: { flex: 2, minWidth: 0 },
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

export function AppShell(props: AppShellProps): JSX.Element {
  const styles = useStyles()
  const {
    rows,
    cols,
    setGridSize,
    proxyLine,
    launchUrl,
    onProxyLineChange,
    onLaunchUrlChange,
    quickLaunch,
    panelOpen,
    togglePanel,
    showProxyLabels,
    onToggleProxyLabels,
    chromeVisible,
    onToggleChrome,
    isMaximized,
    stats,
    statusCounts,
    openMenu,
    onMenuOpenChange,
    switchMenu,
    onPresetsOpenChange,
    handleExport,
    openSettings,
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

  return (
    <div className={styles.chrome} style={drag}>
      {/* ── ROW 1: identity · menus · status · stats · window controls ── */}
      <div className={styles.row}>
        <div className={styles.menuBar} style={noDrag}>
          <span className={styles.logo}>
            <span className={styles.logoAccent}>Pan</span>optly
          </span>

          <MenuBarButton id="file" label="File" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem secondaryContent="Ctrl+S" onClick={() => window.panoptly.session.save()}>Save Session</MenuItem>
              <MenuItem secondaryContent="Ctrl+O" onClick={() => window.panoptly.session.load()}>Load Session</MenuItem>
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
            </MenuList>
          </MenuBarButton>

          <MenuBarButton id="view" label="View" styles={styles} openMenu={openMenu} onMenuOpenChange={onMenuOpenChange} switchMenu={switchMenu}>
            <MenuList>
              <MenuItem icon={showProxyLabels ? <Checkmark16Regular /> : undefined} onClick={onToggleProxyLabels}>Proxy Labels</MenuItem>
              <MenuItem icon={chromeVisible ? <Checkmark16Regular /> : undefined} onClick={onToggleChrome}>Cell Browser Bars</MenuItem>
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

        {statusCounts.live + statusCounts.loading + statusCounts.dead > 0 && (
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
          </div>
        )}

        <Tooltip content="Panoptly process CPU and RAM (all active cells)" relationship="label">
          <Text className={styles.stats} size={200} style={noDrag}>
            CPU {stats.cpuPercent.toFixed(1)}% · RAM {stats.ramMb.toFixed(0)}MB
          </Text>
        </Tooltip>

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

      {/* ── ROW 2: grid size · presets · config · quick launch ── */}
      <div className={mergeClasses(styles.row, styles.rowTwo)} style={noDrag}>
        <Text className={styles.label}>Rows</Text>
        <SpinButton className={styles.spin} size="small" min={1} max={20} value={rows} displayValue={String(rows)} onChange={onRows} />
        <Text className={styles.label}>Cols</Text>
        <SpinButton className={styles.spin} size="small" min={1} max={30} value={cols} displayValue={String(cols)} onChange={onCols} />

        <Menu onOpenChange={(_e, d) => onPresetsOpenChange(d.open)}>
          <MenuTrigger disableButtonEnhancement>
            <Tooltip content="Grid size presets" relationship="label">
              <Button size="small" appearance="subtle" icon={<Grid20Regular />} />
            </Tooltip>
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              {GRID_PRESETS.map((p) => (
                <MenuItem
                  key={p.label}
                  secondaryContent={p.tag ?? `${p.rows}×${p.cols}`}
                  onClick={() => setGridSize(p.rows, p.cols)}
                >
                  {p.label} — {p.description}
                </MenuItem>
              ))}
            </MenuList>
          </MenuPopover>
        </Menu>

        <div className={styles.divider} />

        <Tooltip content={panelOpen ? 'Close config panel' : 'Open config panel'} relationship="label">
          <ToggleButton
            size="small"
            checked={panelOpen}
            appearance={panelOpen ? 'subtle' : 'primary'}
            icon={<AppsList20Regular />}
            onClick={togglePanel}
          >
            {panelOpen ? '' : 'Config'}
          </ToggleButton>
        </Tooltip>

        <div className={styles.divider} />

        <div className={styles.quickLaunch}>
          <Input
            className={styles.proxyInput}
            size="small"
            placeholder="proxy (user:pass@host:port)"
            value={proxyLine}
            onChange={(_e, d) => onProxyLineChange(d.value)}
            input={{ style: { fontFamily: tokens.fontFamilyMonospace } }}
          />
          <Input
            className={styles.urlInput}
            size="small"
            placeholder="URL"
            value={launchUrl}
            onChange={(_e, d) => onLaunchUrlChange(d.value)}
            onKeyDown={(e) => e.key === 'Enter' && quickLaunch()}
            input={{ style: { fontFamily: tokens.fontFamilyMonospace } }}
          />
          <Tooltip content="Launch / navigate all cells" relationship="label">
            <Button appearance="primary" size="small" icon={<Rocket20Regular />} onClick={quickLaunch}>
              Quick Launch
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  )
}
