import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { RailSection } from '../RailSection'

describe('RailSection', () => {
  it('shows the body + count badge when open', () => {
    render(
      <RailSection title="Launch presets" open onToggle={vi.fn()} count={3}>
        <div>body content</div>
      </RailSection>,
    )
    expect(screen.getByText('body content')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Launch presets/ }).getAttribute('aria-expanded')).toBe('true')
  })

  it('hides the body when collapsed (header + count still show)', () => {
    render(
      <RailSection title="Notifications" open={false} onToggle={vi.fn()} count={5}>
        <div>body content</div>
      </RailSection>,
    )
    expect(screen.queryByText('body content')).toBeNull()
    expect(screen.getByText('5')).toBeTruthy() // count persists so a collapsed section signals content
    expect(screen.getByRole('button', { name: /Notifications/ }).getAttribute('aria-expanded')).toBe('false')
  })

  it('omits the count badge at zero', () => {
    render(<RailSection title="Notifications" open onToggle={vi.fn()} count={0}><div>x</div></RailSection>)
    expect(screen.queryByText('0')).toBeNull()
  })

  it('toggles via the header button', () => {
    const onToggle = vi.fn()
    render(<RailSection title="Launch presets" open onToggle={onToggle}><div>x</div></RailSection>)
    fireEvent.click(screen.getByRole('button', { name: /Launch presets/ }))
    expect(onToggle).toHaveBeenCalledTimes(1)
  })

  it('renders the header action only while open', () => {
    const action = <button>Clear</button>
    const { rerender } = render(
      <RailSection title="Notifications" open onToggle={vi.fn()} headerAction={action}><div>x</div></RailSection>,
    )
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy()
    rerender(
      <RailSection title="Notifications" open={false} onToggle={vi.fn()} headerAction={action}><div>x</div></RailSection>,
    )
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull()
  })
})
