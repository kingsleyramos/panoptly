import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ParkedTray from '../../../renderer/src/ParkedTray'
import { mockPanoptly } from '../../setup'
import { toast } from '../../../renderer/src/toast/Toaster'
import type { ParkedCellInfo } from '../../../shared/types'

// #28 — Destroy is deferred behind an undo window; mock the toast so we can
// reach the "Undo" action it offers without mounting the Fluent toaster.
vi.mock('../../../renderer/src/toast/Toaster', () => ({
  toast: Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    loading: vi.fn(),
    dismiss: vi.fn(),
  }),
}))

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

  // #12 — the slot column is 1-based (slot index 3 reads as "4").
  it('shows the 1-based slot number in the table', () => {
    render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByText('4')).toBeTruthy()
  })

  // #28 — partition ids are shown compact (no persist: prefix, short timestamp).
  it('shows a shortened partition id', () => {
    render(<ParkedTray cells={[cell2]} totalSlots={6} occupiedSlots={new Set()} />)
    openManage()
    expect(screen.getByText('cell-5·7890')).toBeTruthy()
    expect(screen.queryByText('cell-5-1234567890')).toBeNull()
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
    fireEvent.click(screen.getByRole('button', { name: 'Restore parked cell' }))
    expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('persist:cell-3', 3)
  })

  // N24 — bulk-action bar: with no selection, "Restore all" / "Discard all"
  // operate on every parked cell.
  describe('bulk actions (N24)', () => {
    it('"Restore all" remounts every cell, each to its own free slot', () => {
      render(<ParkedTray cells={[cell1, cell2]} totalSlots={6} occupiedSlots={new Set()} />)
      openManage()
      fireEvent.click(screen.getByRole('button', { name: 'Restore all' }))
      expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('persist:cell-3', 3)
      expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('cell-5-1234567890', 5)
    })

    it('selecting rows scopes the bulk action to the selection', () => {
      render(<ParkedTray cells={[cell1, cell2]} totalSlots={6} occupiedSlots={new Set()} />)
      openManage()
      fireEvent.click(screen.getByRole('checkbox', { name: /Select parked cell 6/ }))
      // The button now reads "Restore (1)" and targets only the selected cell.
      fireEvent.click(screen.getByRole('button', { name: 'Restore (1)' }))
      expect(mockPanoptly.parked.remount).toHaveBeenCalledTimes(1)
      expect(mockPanoptly.parked.remount).toHaveBeenCalledWith('cell-5-1234567890', 5)
    })

    it('two restores never claim the same free slot', () => {
      // Both originals occupied → both fall back to distinct empty slots.
      render(<ParkedTray cells={[cell1, cell2]} totalSlots={6} occupiedSlots={new Set([3, 5])} />)
      openManage()
      fireEvent.click(screen.getByRole('button', { name: 'Restore all' }))
      const slots = mockPanoptly.parked.remount.mock.calls.map((c: unknown[]) => c[1])
      expect(new Set(slots).size).toBe(slots.length) // all distinct
    })
  })

  // #28 — destructive Discard now defers behind an undo window.
  describe('deferred discard with undo (#28)', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    const clickDestroy = (): void => {
      openManage()
      fireEvent.click(screen.getByRole('button', { name: 'Discard parked cell' }))
    }

    it('does not destroy immediately, but fires after the undo window elapses', () => {
      render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
      clickDestroy()
      expect(mockPanoptly.parked.destroy).not.toHaveBeenCalled()
      vi.advanceTimersByTime(6000)
      expect(mockPanoptly.parked.destroy).toHaveBeenCalledWith('persist:cell-3')
    })

    it('offers an Undo that cancels the pending destroy', () => {
      render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
      clickDestroy()
      const opts = (toast.warning as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[1]
      expect(opts?.action?.label).toBe('Undo')
      opts.action.onClick() // user clicks Undo
      vi.advanceTimersByTime(6000)
      expect(mockPanoptly.parked.destroy).not.toHaveBeenCalled()
    })

    it('ignores a second Discard click while one is already pending', () => {
      render(<ParkedTray cells={[cell1]} totalSlots={6} occupiedSlots={new Set()} />)
      openManage()
      const btn = screen.getByRole('button', { name: 'Discard parked cell' })
      fireEvent.click(btn)
      fireEvent.click(btn)
      vi.advanceTimersByTime(6000)
      expect(mockPanoptly.parked.destroy).toHaveBeenCalledTimes(1)
    })
  })
})
