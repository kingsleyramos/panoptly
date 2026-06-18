import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { CellTile, type CellTileProps } from '../../../renderer/src/cells/CellTile'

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
    ...overrides,
  }
  render(<CellTile {...props} />)
  return { onLaunch }
}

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
