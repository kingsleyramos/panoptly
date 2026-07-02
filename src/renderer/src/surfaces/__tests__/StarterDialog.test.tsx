import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { StarterDialog } from '../StarterDialog'

function setup(over: Record<string, unknown> = {}) {
  const props = {
    open: true,
    onImportList: vi.fn(),
    onDismiss: vi.fn(),
    ...over,
  }
  render(<StarterDialog {...(props as never)} />)
  return props
}

// ONB-02/04 + NAV-01: the old 2×2 grid promised a single-URL broadcast the sheet
// didn't do and routed a "Set up proxies first" card to a proxy-pool store. Pools
// became per-workspace Launch presets (created from the Launch sheet), so that
// card had no destination — the starter is now two honest on-ramps, with the
// proxy-isolation message folded into the recommended launch card.
describe('StarterDialog (onboarding on-ramps)', () => {
  it('shows the two on-ramp cards + the subtitle', () => {
    setup()
    expect(screen.getByText('Launch from a list')).toBeTruthy()
    expect(screen.getByText('Start blank')).toBeTruthy()
    // The removed pool-store card must not linger.
    expect(screen.queryByText('Set up proxies first')).toBeNull()
    expect(screen.getByText(/control room for isolated browsing/i)).toBeTruthy()
  })

  it('flags "Launch from a list" as the one recommended on-ramp', () => {
    setup()
    expect(screen.getAllByText('RECOMMENDED')).toHaveLength(1)
  })

  it('each card routes to its handler', () => {
    const p = setup()
    fireEvent.click(screen.getByText('Launch from a list'))
    expect(p.onImportList).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Start blank'))
    expect(p.onDismiss).toHaveBeenCalled()
  })

  it('renders nothing when closed', () => {
    setup({ open: false })
    expect(screen.queryByText('Launch from a list')).toBeNull()
  })
})
