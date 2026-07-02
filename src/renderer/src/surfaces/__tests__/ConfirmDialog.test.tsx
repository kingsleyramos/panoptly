import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ConfirmDialog } from '../ConfirmDialog'

function setup(props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}): {
  onConfirm: ReturnType<typeof vi.fn>
  onClose: ReturnType<typeof vi.fn>
} {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <ConfirmDialog open title="Close cells?" confirmLabel="Close 6" onConfirm={onConfirm} onClose={onClose} {...props}>
      <p>This ends 6 sessions.</p>
    </ConfirmDialog>,
  )
  return { onConfirm, onClose }
}

describe('ConfirmDialog (shared destructive confirm)', () => {
  it('shows the title, body, and a count-bearing confirm label', () => {
    setup()
    expect(screen.getByText('Close cells?')).toBeTruthy()
    expect(screen.getByText('This ends 6 sessions.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Close 6' })).toBeTruthy()
  })

  it('fires onConfirm from the action button and onClose from Cancel', () => {
    const { onConfirm, onClose } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Close 6' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('renders nothing when closed', () => {
    render(
      <ConfirmDialog open={false} title="Nope" confirmLabel="Go" onConfirm={vi.fn()} onClose={vi.fn()}>
        <p>hidden</p>
      </ConfirmDialog>,
    )
    expect(screen.queryByText('Nope')).toBeNull()
  })
})
