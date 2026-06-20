import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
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
    statusCounts: { live: 0, loading: 0, dead: 0 },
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

describe('AppShell', () => {
  // Backlog #1 — the launch-bar "Tabs" SpinButton had no accessible name, which
  // axe flags as a critical `label` violation (14 occurrences across states).
  describe('form-control labels (a11y)', () => {
    it('gives the Tabs cell-count SpinButton an accessible name', () => {
      render(<AppShell {...makeProps()} />)
      const spin = screen.getByRole('spinbutton', { name: /tabs/i })
      expect(spin).toBeTruthy()
    })
  })
})
