import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ParkedTray from '../../../renderer/src/ParkedTray'
import { mockPanoptly } from '../../setup'
import type { ParkedCellInfo } from '../../../shared/types'

const cell1: ParkedCellInfo = {
  partition: 'persist:cell-3',
  originalSlotIndex: 3,
  persistent: true,
  lastUrl: 'https://example.com',
}

const cell2: ParkedCellInfo = {
  partition: 'cell-5-1234567890',
  originalSlotIndex: 5,
  persistent: false,
  lastUrl: undefined,
}

describe('ParkedTray', () => {
  it('renders nothing when cells array is empty', () => {
    const { container } = render(
      <ParkedTray cells={[]} totalSlots={6} occupiedSlots={new Set()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders the parked count badge', () => {
    render(<ParkedTray cells={[cell1, cell2]} totalSlots={6} occupiedSlots={new Set()} />)
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.getByText(/parked cells/)).toBeTruthy()
  })

  it('initially shows the tray collapsed (no table visible)', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    // Table should not be visible until expanded
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('expands to show the table when clicked', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    const toggleBtn = screen.getByText(/parked cell/)
    fireEvent.click(toggleBtn)
    expect(screen.getByRole('table')).toBeTruthy()
  })

  it('shows originalSlotIndex in the table after expanding', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    fireEvent.click(screen.getByText(/parked cell/))
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('shows the last URL in the table', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    fireEvent.click(screen.getByText(/parked cell/))
    expect(screen.getByText('https://example.com')).toBeTruthy()
  })

  it('shows "—" when lastUrl is undefined', () => {
    render(<ParkedTray cells={[cell2]} totalSlots={6} occupiedSlots={new Set()} />)
    fireEvent.click(screen.getByText(/parked cell/))
    expect(screen.getByText('—')).toBeTruthy()
  })

  it('calls parked.remount with originalSlotIndex when slot is empty', () => {
    const occupied = new Set<number>() // slot 3 is empty
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={occupied} />)
    fireEvent.click(screen.getByText(/parked cell/))
    const remountBtn = screen.getByText(/Remount/)
    fireEvent.click(remountBtn)
    expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('persist:cell-3', 3)
  })

  it('calls parked.destroy with the partition on destroy click', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    fireEvent.click(screen.getByText(/parked cell/))
    const destroyBtn = document.querySelector('button[title="Close cell"]') ??
      screen.getAllByRole('button').find(b => b.querySelector('svg'))
    // Find the X button
    const xBtns = screen.getAllByRole('button').filter(b => !b.textContent?.includes('Remount'))
    // Last button after Remount is the destroy X
    const lastActionBtn = xBtns[xBtns.length - 1]
    fireEvent.click(lastActionBtn)
    expect(mockPanoptly.parked.destroy).toHaveBeenCalledWith('persist:cell-3')
  })
})
