import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { StarterDialog } from '../StarterDialog'

function setup(over: Record<string, unknown> = {}) {
  const props = {
    open: true,
    onImportList: vi.fn(),
    onSetupProxies: vi.fn(),
    onDismiss: vi.fn(),
    ...over,
  }
  render(<StarterDialog {...(props as never)} />)
  return props
}

// ONB-02/04: the old 2×2 grid had a "Same URL · all cells" card promising a
// single-URL broadcast the Launch sheet didn't do, a near-duplicate "Import
// list" card, and two competing "pick me" signals (accent border + RECOMMENDED
// badge). Merged into one honest launch card + one recommended signal.
describe('StarterDialog (onboarding on-ramps)', () => {
  it('shows the three on-ramp cards + the subtitle', () => {
    setup()
    expect(screen.getByText('Launch from a list')).toBeTruthy()
    expect(screen.getByText('Set up proxies first')).toBeTruthy()
    expect(screen.getByText('Start blank')).toBeTruthy()
    expect(screen.getByText(/control room for isolated browsing/i)).toBeTruthy()
  })

  it('flags "Set up proxies first" as the one recommended on-ramp', () => {
    setup()
    expect(screen.getAllByText('RECOMMENDED')).toHaveLength(1)
  })

  it('each card routes to its handler', () => {
    const p = setup()
    fireEvent.click(screen.getByText('Launch from a list'))
    expect(p.onImportList).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Set up proxies first'))
    expect(p.onSetupProxies).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Start blank'))
    expect(p.onDismiss).toHaveBeenCalled()
  })

  it('renders nothing when closed', () => {
    setup({ open: false })
    expect(screen.queryByText('Launch from a list')).toBeNull()
  })
})
