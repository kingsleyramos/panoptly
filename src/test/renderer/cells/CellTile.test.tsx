import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CellTile, type CellTileProps } from '../../../renderer/src/cells/CellTile'
import { mockPanoptly } from '../../setup'

function renderTile(overrides: Partial<CellTileProps> = {}): { onLaunch: ReturnType<typeof vi.fn> } {
  const onLaunch = vi.fn()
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
    onLaunch,
    isFocused: false,
    onFocus: vi.fn(),
    onKeyDown: vi.fn(),
    ...overrides,
  }
  render(<CellTile {...props} />)
  return { onLaunch }
}

// C12 — roving tabindex grid nav: the tile is a focusable group; only the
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

// 4b — a dead/crashed cell shows a designed full-body error and asks main to
// hide the native body so the DOM error can cover it.
describe('CellTile error state (4b)', () => {
  it('shows the error overlay and hides the native body on a dead cell', () => {
    renderTile({ isLive: true, browserStatus: 'dead', loadError: { code: -105, description: 'NAME_NOT_RESOLVED' } })
    expect(screen.getByText("This page can't load")).toBeTruthy()
    expect(screen.getByText('Reload')).toBeTruthy() // the error-body button (text), not the icon-only header reload
    expect(mockPanoptly.cell.setBodyVisible).toHaveBeenCalledWith(0, false)
  })

  it('keeps the native body visible for a healthy live cell', () => {
    renderTile({ isLive: true, browserStatus: 'live' })
    expect(screen.queryByText("This page can't load")).toBeNull()
    expect(mockPanoptly.cell.setBodyVisible).toHaveBeenCalledWith(0, true)
  })
})

describe('CellTile empty slot launch affordance', () => {
  it('launches when the Launch button is clicked', () => {
    const { onLaunch } = renderTile()
    fireEvent.click(screen.getByRole('button', { name: /launch cell 1/i }))
    expect(onLaunch).toHaveBeenCalledTimes(1)
  })

  // Regression: clicking empty space in the cell used to launch a browser,
  // which made accidental opens easy. Only the + button should launch now.
  it('does not launch when clicking elsewhere in the cell', () => {
    const { onLaunch } = renderTile()
    const button = screen.getByRole('button', { name: /launch cell 1/i })
    const tile = button.closest('div')?.parentElement as HTMLElement
    fireEvent.click(tile)
    expect(onLaunch).not.toHaveBeenCalled()
  })
})
