import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { NotificationsSection } from '../NotificationsSection'
import { toast, notifications } from '../store'

beforeEach(() => notifications._reset())

describe('NotificationsSection', () => {
  it('shows the empty state with no notifications', () => {
    render(<NotificationsSection />)
    expect(screen.getByText('No notifications yet.')).toBeTruthy()
  })

  it('lists notifications newest-first', () => {
    toast.success('Saved preset "A"')
    toast.error('No data to export')
    render(<NotificationsSection />)
    const titles = screen.getAllByText(/Saved preset "A"|No data to export/).map((n) => n.textContent)
    expect(titles).toEqual(['No data to export', 'Saved preset "A"'])
  })

  it('runs the Undo action and removes the item', () => {
    const onUndo = vi.fn()
    toast('Deleted preset "A"', { action: { label: 'Undo', onClick: onUndo } })
    render(<NotificationsSection />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    })
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Deleted preset "A"')).toBeNull()
  })

  it('dismisses a single notification', () => {
    toast.info('keep me')
    toast.info('drop me')
    render(<NotificationsSection />)
    const dropRow = screen.getByText('drop me').closest('.notifications__item') as HTMLElement
    act(() => {
      fireEvent.click(dropRow.querySelector('button[aria-label="Dismiss notification"]') as HTMLElement)
    })
    expect(screen.queryByText('drop me')).toBeNull()
    expect(screen.getByText('keep me')).toBeTruthy()
  })

  it('clears all notifications', () => {
    toast.info('a')
    toast.info('b')
    render(<NotificationsSection />)
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    })
    expect(screen.getByText('No notifications yet.')).toBeTruthy()
  })
})
