import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { AppShell, type AppShellProps } from '../AppShell'
import { EMPTY_FILTER } from '../../table/filter'
import type { SearchCellRow } from '../searchCells'

const SEARCH_SAMPLE: SearchCellRow[] = [
  { slot: 0, live: true, statusKey: 'live', statusLabel: 'Live', label: 'persona-ber-01', geo: 'DE Berlin', ip: '104.21.45.82', proxyHost: 'gateway.io:8080', url: 'https://example.com/', pageTitle: 'Example Domain' },
  { slot: 1, live: false, statusKey: 'idle', statusLabel: 'Idle', label: 'persona-nyc-02', geo: 'US New York', ip: '198.51.10.4', proxyHost: 'edge.example:3128', url: '', pageTitle: '' },
]

/** Build AppShellProps with sane defaults; override per test. */
function makeProps(overrides: Partial<AppShellProps> = {}): AppShellProps {
  return {
    rows: 2,
    cols: 3,
    gridCount: 6,
    setGridSize: vi.fn(),
    gridSizing: { mode: 'fit', dir: 'vertical' },
    onSetGridSizing: vi.fn(),
    workspaceName: 'Untitled',
    filterText: '',
    onFilterText: vi.fn(),
    searchCells: [],
    onSearchSelect: vi.fn(),
    searchCommitted: false,
    onCommitSearch: vi.fn(),
    onClearSearch: vi.fn(),
    tableFilter: EMPTY_FILTER,
    onTableFilterChange: vi.fn(),
    onOpenImport: vi.fn(),
    launchActive: false,
    launchDone: 0,
    launchTotal: 0,
    onCancelLaunch: vi.fn(),
    onResetGrid: vi.fn(),
    activeCells: 0,
    selectMode: false,
    onToggleSelectMode: vi.fn(),
    viewMode: 'grid',
    onViewModeChange: vi.fn(),
    showProxyLabels: false,
    onToggleProxyLabels: vi.fn(),
    chromeVisible: true,
    onToggleChrome: vi.fn(),
    columnToggles: [],
    onToggleColumn: vi.fn(),
    onReorderColumns: vi.fn(),
    onResetTableColumns: vi.fn(),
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
    statusCounts: { live: 0, loading: 0, idle: 0, dead: 0, crashed: 0, proxyDead: 0, proxyLeak: 0, parked: 0 },
    openMenu: null,
    onMenuOpenChange: vi.fn(),
    switchMenu: vi.fn(),
    onOverlayOpenChange: vi.fn(),
    onExportWorkspace: vi.fn(),
    onExportResults: vi.fn(),
    onCopyIps: vi.fn(),
    openSettings: vi.fn(),
    onNewSession: vi.fn(),
    themeMode: 'dark',
    onToggleTheme: vi.fn(),
    soloedSlot: null,
    onExitSolo: vi.fn(),
    ...overrides,
  }
}

// the primary "Launch all" stays in its fixed launch slot in every state.
describe('AppShell — Launch all stays in its fixed slot (M2)', () => {
  it('shows the Launch button whether the per-cell panel is closed or open', () => {
    const { rerender } = render(<AppShell {...makeProps({ viewMode: 'grid' })} />)
    expect(screen.getByTestId('launch-button')).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'table' })} />)
    expect(screen.getByTestId('launch-button')).toBeTruthy()
  })

  it('opens the Import sheet from the Launch button', () => {
    const onOpenImport = vi.fn()
    render(<AppShell {...makeProps({ onOpenImport })} />)
    fireEvent.click(screen.getByTestId('launch-button'))
    expect(onOpenImport).toHaveBeenCalled()
  })

  it('turns the Launch button into a Stop control during a batch launch (#9)', () => {
    const onCancelLaunch = vi.fn()
    const onOpenImport = vi.fn()
    render(<AppShell {...makeProps({ launchActive: true, launchDone: 2, launchTotal: 5, onCancelLaunch, onOpenImport })} />)
    const btn = screen.getByTestId('launch-button')
    expect(btn.textContent).toContain('Stop 2/5')
    fireEvent.click(btn)
    expect(onCancelLaunch).toHaveBeenCalled()
    expect(onOpenImport).not.toHaveBeenCalled() // launching, not opening the sheet
  })
})

// Batch ops are always present in the flat toolbar (Mute disabled until live).
describe('AppShell — batch ops', () => {
  it('disables Mute all when no cells are live', () => {
    render(<AppShell {...makeProps({ liveCount: 0 })} />)
    expect(screen.getByRole('button', { name: /mute all cells/i })).toBeDisabled()
  })

  it('invokes onToggleMuteAll when cells are live', () => {
    const onToggleMuteAll = vi.fn()
    render(<AppShell {...makeProps({ liveCount: 4, onToggleMuteAll })} />)
    fireEvent.click(screen.getByRole('button', { name: /mute all cells/i }))
    expect(onToggleMuteAll).toHaveBeenCalled()
  })

  it('reflects the muted state as Unmute', () => {
    render(<AppShell {...makeProps({ liveCount: 4, anyMuted: true })} />)
    expect(screen.getByRole('button', { name: /unmute all cells/i })).toBeTruthy()
  })

  it('verify all + reload all drive IPC', () => {
    render(<AppShell {...makeProps()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Verify all cells' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reload all cells' }))
    expect(window.panoptly.verifyAll).toHaveBeenCalled()
    expect(window.panoptly.reloadAll).toHaveBeenCalledWith('normal')
  })

  it('no longer offers a Throttle toggle', () => {
    render(<AppShell {...makeProps({ liveCount: 4 })} />)
    expect(screen.queryByRole('button', { name: /throttle/i })).toBeNull()
  })
})

// a crashed renderer is headlined in the view-bar status legend.
describe('AppShell — status legend (M4)', () => {
  it('headlines crashed cells', () => {
    render(<AppShell {...makeProps({ statusCounts: { live: 2, loading: 0, idle: 0, dead: 0, crashed: 3, proxyDead: 0, proxyLeak: 0, parked: 0 } })} />)
    expect(screen.getByText('Crashed')).toBeTruthy()
    expect(screen.getByTitle('3 Crashed')).toBeTruthy()
    expect(screen.getByText('Live')).toBeTruthy()
  })

  // Only "Live" is the always-visible anchor; every other tally (including the
  // app-specific "Proxy fail") appears only once its count is non-zero, so an
  // idle grid doesn't read as a wall of "0 X" noise (NAV-05).
  it('shows only the Live anchor when nothing is running', () => {
    render(<AppShell {...makeProps()} />)
    expect(screen.getByText('Live')).toBeTruthy()
    expect(screen.queryByText('Idle')).toBeNull()
    expect(screen.queryByText('Crashed')).toBeNull()
    expect(screen.queryByText('Proxy fail')).toBeNull()
  })
})

// The menu bar is gone; its functions are direct controls (or the app menu).
describe('AppShell — flat toolbar (no menu bar)', () => {
  it('drops the File/Cells/Layout menu-bar triggers', () => {
    render(<AppShell {...makeProps()} />)
    expect(screen.queryByText('Cells')).toBeNull()
    expect(screen.queryByText('Layout')).toBeNull()
    expect(screen.queryByText('Edit')).toBeNull()
  })

  it('exposes Settings and the Grid/Table view switch directly (theme lives in Settings)', () => {
    render(<AppShell {...makeProps()} />)
    expect(screen.getByRole('button', { name: 'Settings' })).toBeTruthy()
    // The Dark/Light toggle moved into Settings → Appearance; it is no longer in the toolbar.
    expect(screen.queryByText('Dark')).toBeNull()
    expect(screen.queryByText('Light')).toBeNull()
    expect(screen.getByTestId('advanced-toggle')).toBeTruthy()
  })

  it('opens settings via the gear', () => {
    const openSettings = vi.fn()
    render(<AppShell {...makeProps({ openSettings })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(openSettings).toHaveBeenCalled()
  })

  it('shows the workspace name + a filter input; Launch opens the Import sheet (no list mgmt in the toolbar)', () => {
    render(<AppShell {...makeProps({ workspaceName: 'ops-pool-3' })} />)
    expect(screen.getByText('ops-pool-3')).toBeTruthy()
    expect(screen.getByPlaceholderText('Search cells…')).toBeTruthy()
    // The Launch button is a launch control that opens the Import sheet — URLs +
    // proxies are managed there, not in a toolbar popover.
    expect(screen.getByRole('button', { name: 'Launch from list' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Launch options (URL, proxies)' })).toBeNull()
    expect(screen.queryByRole('button', { name: /quick proxies/i })).toBeNull()
  })
})

// Live-search dropdown (toolbar): focus → tips, type → results / no-match,
// Enter → committed `⌕ N of M` scope chip, ✕ → clear. (search-dropdown.html)
describe('AppShell — live-search dropdown', () => {
  it('opens the tips state on focus (SEARCH ACROSS legend + TRY examples)', () => {
    render(<AppShell {...makeProps()} />)
    fireEvent.focus(screen.getByLabelText('Search cells'))
    expect(screen.getByText('Search across')).toBeTruthy()
    expect(screen.getByText('Label')).toBeTruthy()
    expect(screen.getByText('gateway.io')).toBeTruthy()
  })

  it('previews matching cells with an N-of-M count and a field badge', () => {
    render(<AppShell {...makeProps({ filterText: 'ber', searchCells: SEARCH_SAMPLE })} />)
    fireEvent.focus(screen.getByLabelText('Search cells'))
    // Only persona-ber-01 contains "ber".
    expect(screen.getByText('1 of 2 cells')).toBeTruthy()
    expect(screen.getByText('Live · DE Berlin · 104.21.45.82')).toBeTruthy()
  })

  it('selects a result (focus cell + scroll) on row pick', () => {
    const onSearchSelect = vi.fn()
    render(<AppShell {...makeProps({ filterText: 'ber', searchCells: SEARCH_SAMPLE, onSearchSelect })} />)
    fireEvent.focus(screen.getByLabelText('Search cells'))
    fireEvent.mouseDown(screen.getByText('Live · DE Berlin · 104.21.45.82').closest('button')!)
    expect(onSearchSelect).toHaveBeenCalledWith(0)
  })

  it('shows the no-match empty state with a Clear search action', () => {
    const onClearSearch = vi.fn()
    render(<AppShell {...makeProps({ filterText: 'zzzz', searchCells: SEARCH_SAMPLE, onClearSearch })} />)
    fireEvent.focus(screen.getByLabelText('Search cells'))
    expect(screen.getByText('No cells match')).toBeTruthy()
    fireEvent.mouseDown(screen.getByText('Clear search'))
    expect(onClearSearch).toHaveBeenCalled()
  })

  it('commits the query on Enter', () => {
    const onCommitSearch = vi.fn()
    render(<AppShell {...makeProps({ filterText: 'ber', searchCells: SEARCH_SAMPLE, onCommitSearch })} />)
    const input = screen.getByLabelText('Search cells')
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onCommitSearch).toHaveBeenCalled()
  })

  it('shows the `⌕ N of M` scope chip once committed', () => {
    render(<AppShell {...makeProps({ filterText: 'ber', searchCells: SEARCH_SAMPLE, searchCommitted: true })} />)
    expect(screen.getByText('1 of 2')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Clear search filter' })).toBeTruthy()
  })
})

// Column visibility (Split + Table): a "Columns ▾" popover wired to the column toggles.
describe('AppShell — column visibility (Split + Table)', () => {
  it('shows the Columns control in Split + Table, not Grid', () => {
    const { rerender } = render(<AppShell {...makeProps({ viewMode: 'grid' })} />)
    expect(screen.queryByRole('button', { name: 'Columns' })).toBeNull()
    rerender(<AppShell {...makeProps({ viewMode: 'split' })} />)
    expect(screen.getByRole('button', { name: 'Columns' })).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'table' })} />)
    expect(screen.getByRole('button', { name: 'Columns' })).toBeTruthy()
  })

  it('toggles a column from the popover', () => {
    const onToggleColumn = vi.fn()
    render(
      <AppShell
        {...makeProps({
          viewMode: 'table',
          columnToggles: [{ id: 'geo', label: 'Geo', visible: true }],
          onToggleColumn,
        })}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }))
    fireEvent.click(screen.getByRole('button', { name: 'Geo' }))
    expect(onToggleColumn).toHaveBeenCalledWith('geo')
  })
})

// Select mode (▤ Select) is available in every view (grid tiles + table rows).
describe('AppShell — select mode (all views)', () => {
  it('shows the Select toggle in Grid, Split, and Table', () => {
    const { rerender } = render(<AppShell {...makeProps({ viewMode: 'grid' })} />)
    expect(screen.getByRole('button', { name: 'Select' })).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'split' })} />)
    expect(screen.getByRole('button', { name: 'Select' })).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'table' })} />)
    expect(screen.getByRole('button', { name: 'Select' })).toBeTruthy()
  })

  it('toggles select mode from the view bar', () => {
    const onToggleSelectMode = vi.fn()
    render(<AppShell {...makeProps({ onToggleSelectMode })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Select' }))
    expect(onToggleSelectMode).toHaveBeenCalled()
  })
})

// The view switch is a 3-way Grid / Split / Table segmented control (design §6.5b).
describe('AppShell — view switch (Grid / Split / Table)', () => {
  it('renders all three view segments', () => {
    render(<AppShell {...makeProps({ viewMode: 'grid' })} />)
    expect(screen.getByTestId('grid-toggle')).toBeTruthy()
    expect(screen.getByTestId('split-toggle')).toBeTruthy()
    expect(screen.getByTestId('advanced-toggle')).toBeTruthy()
  })

  it('requests the Split view when the Split segment is picked', () => {
    const onViewModeChange = vi.fn()
    render(<AppShell {...makeProps({ viewMode: 'grid', onViewModeChange })} />)
    fireEvent.click(screen.getByTestId('split-toggle'))
    expect(onViewModeChange).toHaveBeenCalledWith('split')
  })
})

// Grid sizing & scroll (▦): Fit / Pages / Snap-scroll + Direction toggle.
describe('AppShell — grid sizing menu (▦)', () => {
  it('shows the sizing control in Grid + Split, not Table', () => {
    const { rerender } = render(<AppShell {...makeProps({ viewMode: 'grid' })} />)
    expect(screen.getByRole('button', { name: /Grid sizing and scroll/ })).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'split' })} />)
    expect(screen.getByRole('button', { name: /Grid sizing and scroll/ })).toBeTruthy()
    rerender(<AppShell {...makeProps({ viewMode: 'table' })} />)
    expect(screen.queryByRole('button', { name: /Grid sizing and scroll/ })).toBeNull()
  })

  it('switches the sizing mode from the popover', () => {
    const onSetGridSizing = vi.fn()
    render(<AppShell {...makeProps({ onSetGridSizing })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    fireEvent.click(screen.getByText('Pages'))
    expect(onSetGridSizing).toHaveBeenCalledWith({ mode: 'pages', dir: 'vertical' })
  })

  it('hides the Direction toggle in Fit', () => {
    render(<AppShell {...makeProps({ gridSizing: { mode: 'fit', dir: 'vertical' } })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    expect(screen.queryByText('Horizontal')).toBeNull()
  })

  it('shows the Direction toggle for Pages / Snap-scroll and updates the direction', () => {
    const onSetGridSizing = vi.fn()
    render(<AppShell {...makeProps({ gridSizing: { mode: 'pages', dir: 'vertical' }, onSetGridSizing })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    fireEvent.click(screen.getByText('Horizontal'))
    expect(onSetGridSizing).toHaveBeenCalledWith({ mode: 'pages', dir: 'horizontal' })
  })
})

// Grid sizing is now a cols×rows stepper inside the ▦ Fit ▾ dropdown (no presets).
describe('AppShell — grid steppers (in the sizing dropdown)', () => {
  it('the cols/rows steppers change the grid', () => {
    const setGridSize = vi.fn()
    render(<AppShell {...makeProps({ setGridSize, cols: 2, rows: 2 })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Increase Columns' }))
    expect(setGridSize).toHaveBeenCalledWith(2, 3) // (rows, cols+1)
  })

  it('shrinks below the active-cell count without blocking (grid is a window, not a capacity)', () => {
    // C×R is the per-screen window now (grid-sizing-redesign §3) — a smaller grid
    // re-pages the cells, it never orphans them. So there is no active-cell floor
    // and no warning, even when the shrink takes C×R below the live count.
    const setGridSize = vi.fn()
    render(<AppShell {...makeProps({ setGridSize, cols: 2, rows: 2, activeCells: 15, gridSizing: { mode: 'fit', dir: 'vertical' } })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    // 2×2 = 4 already holds 15 cells across pages; dropping a column still applies.
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Columns' }))
    expect(setGridSize).toHaveBeenCalledWith(2, 1) // (rows, cols-1)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shrinks below the active-cell count in Pages / Snap-scroll too', () => {
    const setGridSize = vi.fn()
    render(<AppShell {...makeProps({ setGridSize, cols: 2, rows: 2, activeCells: 15, gridSizing: { mode: 'pages', dir: 'vertical' } })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Decrease Columns' }))
    expect(setGridSize).toHaveBeenCalledWith(2, 1)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  // Fit auto-grows rows to ceil(N/C); the Rows stepper must reflect that effective
  // value (not the stored R) so the dropdown matches the on-screen grid, and floor
  // the decrement there — you can't show fewer rows than it takes to fit all cells.
  it('shows the effective (auto-grown) rows in Fit, floored at the fit requirement', () => {
    const setGridSize = vi.fn()
    render(<AppShell {...makeProps({ setGridSize, cols: 3, rows: 3, gridCount: 11, gridSizing: { mode: 'fit', dir: 'vertical' } })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    // 11 cells / 3 cols → 4 rows on screen; the decrement is floored at 4.
    expect((screen.getByRole('button', { name: 'Decrease Rows' }) as HTMLButtonElement).disabled).toBe(true)
    // Increasing lifts the window above the fit floor (displayed 4 → sets 5).
    fireEvent.click(screen.getByRole('button', { name: 'Increase Rows' }))
    expect(setGridSize).toHaveBeenCalledWith(5, 3)
  })

  it('shows the stored rows window (not effective) in Pages mode', () => {
    render(<AppShell {...makeProps({ cols: 3, rows: 3, gridCount: 11, gridSizing: { mode: 'pages', dir: 'vertical' } })} />)
    fireEvent.click(screen.getByRole('button', { name: /Grid sizing and scroll/ }))
    // Per-screen window stays 3×3 (overflow goes to pages), so Rows can still go down.
    expect((screen.getByRole('button', { name: 'Decrease Rows' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
