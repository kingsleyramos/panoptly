import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CellTile, type CellTileProps } from '../CellTile'
import { mockPanoptly } from '../../../../test-setup'

function renderTile(overrides: Partial<CellTileProps> = {}): void {
  const props: CellTileProps = {
    index: 0,
    style: {},
    isLive: false,
    isHovered: false,
    chromeVisible: true,
    muted: false,
    hasProxy: false,
    showHint: false,
    onHoverEnter: vi.fn(),
    onHoverLeave: vi.fn(),
    isFocused: false,
    onFocus: vi.fn(),
    onKeyDown: vi.fn(),
    ...overrides,
  }
  render(<CellTile {...props} />)
}

// roving tabindex grid nav: the tile is a focusable group; only the
// current cell is a tab stop, and arrow keys bubble to the grid handler.
describe('CellTile keyboard nav (C12)', () => {
  it('is the tab stop + fires onKeyDown when it is the focused cell', () => {
    const onKeyDown = vi.fn()
    renderTile({ isFocused: true, onKeyDown })
    const tile = screen.getByRole('group', { name: /cell 1/i })
    expect(tile).toHaveAttribute('tabindex', '0')
    fireEvent.keyDown(tile, { key: 'ArrowRight' })
    expect(onKeyDown).toHaveBeenCalled()
  })

  it('is not a tab stop when it is not the focused cell', () => {
    renderTile({ isFocused: false })
    expect(screen.getByRole('group', { name: /cell 1/i })).toHaveAttribute('tabindex', '-1')
  })
})

// 4b — load failures now fall through to Chromium's own error page (no DOM
// overlay, body stays visible); only a crashed renderer gets our overlay + the
// native body hidden so the recovery UI can cover it.
describe('CellTile error state (4b)', () => {
  it('does NOT overlay a dead (load-failure) cell — keeps the native body visible', () => {
    renderTile({ isLive: true, browserStatus: 'dead', loadError: { code: -105, description: 'NAME_NOT_RESOLVED' } })
    expect(screen.queryByText("This page can't load")).toBeNull()
    expect(screen.queryByText('This cell crashed')).toBeNull()
    expect(mockPanoptly.cell.setBodyVisible).toHaveBeenCalledWith(0, true)
  })

  it('shows the crash overlay and hides the native body on a crashed cell', () => {
    renderTile({ isLive: true, browserStatus: 'crashed' })
    expect(screen.getByText('This cell crashed')).toBeTruthy()
    expect(screen.getByText('Relaunch')).toBeTruthy() // the recovery button (text), not the icon-only header reload
    expect(mockPanoptly.cell.setBodyVisible).toHaveBeenCalledWith(0, false)
  })

  it('keeps the native body visible for a healthy live cell', () => {
    renderTile({ isLive: true, browserStatus: 'live' })
    expect(screen.queryByText('This cell crashed')).toBeNull()
    expect(mockPanoptly.cell.setBodyVisible).toHaveBeenCalledWith(0, true)
  })
})

describe('CellTile parked card', () => {
  it('shows the parked card (name + why parked) and fires Activate / Delete', () => {
    const onActivateParked = vi.fn()
    const onDeleteParked = vi.fn()
    renderTile({ isParked: true, parkReason: 'governor-cap', label: 'US-West', onActivateParked, onDeleteParked })
    expect(screen.getByText('US-West')).toBeTruthy()
    expect(screen.getByText(/awake-cell cap/i)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(onActivateParked).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDeleteParked).toHaveBeenCalled()
  })

  it('shows the specific governor condition under the reason', () => {
    renderTile({
      isParked: true,
      parkReason: 'governor-cap',
      parkDetail: 'Awake-cell cap of 8 reached (12 running)',
    })
    expect(screen.getByText(/Memory governor/i)).toBeTruthy()
    expect(screen.getByText('Awake-cell cap of 8 reached (12 running)')).toBeTruthy()
  })

  it('omits the condition line for a manual park', () => {
    renderTile({ isParked: true, parkReason: 'manual' })
    expect(screen.getByText('Parked manually')).toBeTruthy()
    expect(screen.queryByText(/cap of|RAM budget|system memory/i)).toBeNull()
  })
})

describe('CellTile footer', () => {
  const VERIFIED = { slotIndex: 0, ip: '203.0.113.7', geo: 'US', dead: false, direct: false }

  it('renders the device badge (DSK / MOB) only when deviceOverridden is set', () => {
    renderTile({ isLive: true, browserStatus: 'live', proxyVerified: VERIFIED, deviceOverridden: true, mobile: false })
    expect(screen.getByText('DSK')).toBeTruthy()
  })

  it('omits the device badge when deviceOverridden is false', () => {
    renderTile({ isLive: true, browserStatus: 'live', proxyVerified: VERIFIED, deviceOverridden: false, mobile: false })
    expect(screen.queryByText('DSK')).toBeNull()
    expect(screen.queryByText('MOB')).toBeNull()
  })

  it('copying the exit IP does NOT toggle bulk selection (stopPropagation)', () => {
    // navigator.clipboard is absent in jsdom — stub it so the copy handler runs.
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
    const onToggleSelect = vi.fn()
    renderTile({ isLive: true, browserStatus: 'live', proxyVerified: VERIFIED, selecting: true, onToggleSelect })
    // The IP-copy button's accessible name is the IP it shows.
    fireEvent.click(screen.getByRole('button', { name: '203.0.113.7' }))
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('203.0.113.7')
    expect(onToggleSelect).not.toHaveBeenCalled()
  })
})

describe('CellTile empty slot', () => {
  // Cells are added only from the top-bar Launch button now; empty slots carry no
  // in-grid launch/add affordance.
  it('has no in-grid launch/add button', () => {
    renderTile()
    expect(screen.queryByRole('button', { name: /add cell/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /launch cell/i })).toBeNull()
  })

  it('points the first empty slot to the top-bar Launch button', () => {
    renderTile({ showHint: true })
    expect(screen.getByText(/Launch button in the top bar/i)).toBeTruthy()
  })
})
