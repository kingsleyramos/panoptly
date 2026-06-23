import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { StarterDialog } from '../../../renderer/src/surfaces/StarterDialog'

function setup(over: Record<string, unknown> = {}) {
  const props = {
    open: true,
    onSameUrl: vi.fn(),
    onImportList: vi.fn(),
    onSetupProxies: vi.fn(),
    onDismiss: vi.fn(),
    ...over,
  }
  render(<StarterDialog {...(props as never)} />)
  return props
}

describe('StarterDialog (2×2 onboarding grid)', () => {
  it('shows the four on-ramp cards + the subtitle', () => {
    setup()
    expect(screen.getByText('Same URL · all cells')).toBeTruthy()
    expect(screen.getByText('Import list')).toBeTruthy()
    expect(screen.getByText('Set up proxies first')).toBeTruthy()
    expect(screen.getByText('Start blank')).toBeTruthy()
    expect(screen.getByText(/control room for isolated browsing/i)).toBeTruthy()
  })

  it('flags "Set up proxies first" as the recommended on-ramp', () => {
    setup()
    expect(screen.getByText('RECOMMENDED')).toBeTruthy()
  })

  it('each card routes to its handler', () => {
    const p = setup()
    fireEvent.click(screen.getByText('Same URL · all cells'))
    expect(p.onSameUrl).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Import list'))
    expect(p.onImportList).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Set up proxies first'))
    expect(p.onSetupProxies).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Start blank'))
    expect(p.onDismiss).toHaveBeenCalled()
  })

  it('renders nothing when closed', () => {
    setup({ open: false })
    expect(screen.queryByText('Same URL · all cells')).toBeNull()
  })
})
