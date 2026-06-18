import { describe, it, expect } from 'vitest'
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

/** The management table lives in a drawer opened via the "Manage" button. */
const openManage = (): void =>
  fireEvent.click(screen.getByRole('button', { name: /Manage/ }))

describe('ParkedTray', () => {
  it('renders nothing when cells array is empty', () => {
    const { container } = render(
      <ParkedTray cells={[]} totalSlots={6} occupiedSlots={new Set()} />
    )
    expect(container.firstChild).toBeNull()
  })

  it('shows the parked count in the dock', () => {
    render(<ParkedTray cells={[cell1, cell2]} totalSlots={6} occupiedSlots={new Set()} />)
    expect(screen.getByText(/2 parked cells/)).toBeTruthy()
  })

  it('keeps the table hidden until Manage is clicked', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('opens the drawer (hiding native cells) with the table when Manage is clicked', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByRole('table')).toBeTruthy()
    expect(mockPanoptly.hideCells).toHaveBeenCalled()
  })

  it('shows originalSlotIndex in the table', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByText('3')).toBeTruthy()
  })

  it('shows the last URL in the table', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByText('https://example.com')).toBeTruthy()
  })

  it('shows "—" when lastUrl is undefined', () => {
    render(<ParkedTray cells={[cell2]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByText('—')).toBeTruthy()
  })

  it('calls parked.remount with originalSlotIndex when slot is empty', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    fireEvent.click(screen.getByRole('button', { name: /Remount/ }))
    expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('persist:cell-3', 3)
  })

  it('calls parked.destroy with the partition on destroy click', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    fireEvent.click(screen.getByRole('button', { name: 'Destroy parked cell' }))
    expect(mockPanoptly.parked.destroy).toHaveBeenCalledWith('persist:cell-3')
  })
})
