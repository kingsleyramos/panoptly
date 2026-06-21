import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AppShell, type AppShellProps } from '../../../renderer/src/shell/AppShell'

/** Build AppShellProps with sane defaults; override per test. */
function makeProps(overrides: Partial<AppShellProps> = {}): AppShellProps {
  return {
    rows: 2,
    cols: 3,
    setGridSize: vi.fn(),
    onResetGridLayout: vi.fn(),
    proxyText: '',
    launchUrl: '',
    onProxyTextChange: vi.fn(),
    onLaunchUrlChange: vi.fn(),
    quickLaunch: vi.fn(),
    onOpenUrlList: vi.fn(),
    panelOpen: false,
    togglePanel: vi.fn(),
    showProxyLabels: false,
    onToggleProxyLabels: vi.fn(),
    chromeVisible: true,
    onToggleChrome: vi.fn(),
    columnToggles: [],
    onToggleColumn: vi.fn(),
    onResetTableColumns: vi.fn(),
    throttleInactive: false,
    onToggleThrottle: vi.fn(),
    anyMuted: false,
    onToggleMuteAll: vi.fn(),
    mirrorEnabled: false,
    mirrorLeaderSlot: null,
    liveCount: 0,
    onToggleMirror: vi.fn(),
    onMirrorNav: vi.fn(),
    emulationMode: 'off',
    onSetEmulationMode: vi.fn(),
    viewportWidth: 0,
    onSetViewportWidth: vi.fn(),
    locationId: null,
    onSetLocation: vi.fn(),
    isMaximized: false,
    stats: { cpuPercent: 0, ramMb: 0 },
    statusCounts: { live: 0, loading: 0, dead: 0, crashed: 0, proxyDead: 0 },
    openMenu: null,
    onMenuOpenChange: vi.fn(),
    switchMenu: vi.fn(),
    onOverlayOpenChange: vi.fn(),
    handleExport: vi.fn(),
    openSettings: vi.fn(),
    onNewSession: vi.fn(),
    themeMode: 'dark',
    onToggleTheme: vi.fn(),
    ...overrides,
  }
}

// #7 — there were two primary-blue "launch everything" controls visible at once:
// the toolbar "Launch" (URL bar) and the config table's "Launch / Navigate All".
// Only one primary should show at a time. When Advanced (the config table) is
// open, its primary owns the action, so the toolbar Launch is hidden.
describe('AppShell — single primary launch (#7)', () => {
  it('shows the toolbar Launch button when the Advanced panel is closed', () => {
    render(<AppShell {...makeProps({ panelOpen: false })} />)
    expect(screen.queryByTestId('launch-button')).toBeTruthy()
  })

  it('hides the toolbar Launch button while the Advanced panel is open', () => {
    render(<AppShell {...makeProps({ panelOpen: true })} />)
    expect(screen.queryByTestId('launch-button')).toBeNull()
  })
})

// #23 — Mute-all and Throttle were buried (Advanced table / View menu only).
// Surface them as an always-visible bulk cluster once cells are live.
describe('AppShell — always-visible bulk cluster (#23)', () => {
  it('hides the bulk cluster when there are no live cells', () => {
    render(<AppShell {...makeProps({ liveCount: 0 })} />)
    expect(screen.queryByRole('button', { name: /mute all cells/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /throttle inactive cells/i })).toBeNull()
  })

  it('surfaces Mute-all and Throttle in the toolbar when cells are live', () => {
    const onToggleMuteAll = vi.fn()
    const onToggleThrottle = vi.fn()
    render(<AppShell {...makeProps({ liveCount: 4, onToggleMuteAll, onToggleThrottle })} />)
    fireEvent.click(screen.getByRole('button', { name: /mute all cells/i }))
    fireEvent.click(screen.getByRole('button', { name: /throttle inactive cells/i }))
    expect(onToggleMuteAll).toHaveBeenCalled()
    expect(onToggleThrottle).toHaveBeenCalled()
  })

  it('reflects the muted state as Unmute', () => {
    render(<AppShell {...makeProps({ liveCount: 4, anyMuted: true })} />)
    expect(screen.getByRole('button', { name: /unmute all cells/i })).toBeTruthy()
  })
})

// M4 — a crashed renderer is invisible in a 20–30-cell batch unless the toolbar
// headlines it; surface a danger "N crashed" badge alongside live/loading/dead.
describe('AppShell — crashed-cell headline badge (M4)', () => {
  it('shows a "N crashed" badge when cells have crashed', () => {
    render(<AppShell {...makeProps({ statusCounts: { live: 2, loading: 0, dead: 0, crashed: 3, proxyDead: 0 } })} />)
    expect(screen.getByText('3 crashed')).toBeTruthy()
  })

  it('shows no crashed badge when nothing crashed', () => {
    render(<AppShell {...makeProps({ statusCounts: { live: 2, loading: 0, dead: 0, crashed: 0, proxyDead: 0 } })} />)
    expect(screen.queryByText(/crashed/i)).toBeNull()
  })
})

// #41 — there were two parallel cell-count models in the always-visible toolbar:
// a standalone "Tabs" spinner and the R×C grid popover, with no visible link.
// The Tabs spinner is folded into the grid popover; the toolbar now exposes one
// grid control (the R×C button).
describe('AppShell — single grid source of truth (#41)', () => {
  it('exposes one R×C grid button as the always-visible grid control', () => {
    render(<AppShell {...makeProps({ rows: 2, cols: 3 })} />)
    expect(screen.getByRole('button', { name: /grid layout/i })).toBeTruthy()
  })

  it('has no standalone cell-count spinner in the toolbar (folded into the popover)', () => {
    render(<AppShell {...makeProps()} />)
    // Tabs/Rows/Cols spinbuttons now live inside the closed grid popover.
    expect(screen.queryAllByRole('spinbutton')).toHaveLength(0)
  })
})
