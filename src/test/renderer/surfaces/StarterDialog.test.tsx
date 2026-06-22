import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { StarterDialog } from '../../../renderer/src/surfaces/StarterDialog'

function setup(overrides: Record<string, unknown> = {}) {
  const props = {
    open: true,
    defaultUrl: 'https://example.com',
    onDismiss: vi.fn(),
    onSameUrl: vi.fn(),
    onUrlList: vi.fn(),
    onAdvanced: vi.fn(),
    ...overrides,
  }
  render(<StarterDialog {...(props as never)} />)
  return props
}

describe('StarterDialog', () => {
  it('shows the three on-ramps', () => {
    setup()
    expect(screen.getByText('Same URL across cells')).toBeTruthy()
    expect(screen.getByText('A list of URLs')).toBeTruthy()
    expect(screen.getByText('Advanced: URLs × proxies')).toBeTruthy()
  })

  it('Open launches the default URL across the chosen tab count (no proxy = explicit direct)', () => {
    const props = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(props.onSameUrl).toHaveBeenCalledWith('https://example.com', 6, [])
  })

  // M6 / D3 — the primary on-ramp must expose the proxy choice so a proxy-armed
  // user doesn't launch real-IP traffic before discovering Proxies. Entered
  // proxies are passed through (one per tab); blank is an explicit direct launch.
  it('passes entered proxies through Open (one per tab)', () => {
    const props = setup()
    fireEvent.change(screen.getByLabelText(/proxies/i), {
      target: { value: '1.2.3.4:8080\n5.6.7.8:9090' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(props.onSameUrl).toHaveBeenCalledWith('https://example.com', 6, ['1.2.3.4:8080', '5.6.7.8:9090'])
  })

  it('makes the direct-vs-proxied choice explicit on the primary card', () => {
    setup()
    expect(screen.getByText(/connect directly/i)).toBeTruthy()
  })

  it('"A list of URLs" routes to the list flow', () => {
    const props = setup()
    fireEvent.click(screen.getByText('A list of URLs'))
    expect(props.onUrlList).toHaveBeenCalled()
  })

  it('"Advanced" opens the per-cell setup', () => {
    const props = setup()
    fireEvent.click(screen.getByText('Advanced: URLs × proxies'))
    expect(props.onAdvanced).toHaveBeenCalled()
  })

  // #31 — the two secondary on-ramps are clickable cards but gave no visible
  // "actionable" cue; each now carries a trailing chevron (a second glyph
  // beyond its leading category icon).
  it('shows a chevron affordance on each clickable on-ramp card', () => {
    setup()
    const urlListCard = screen.getByText('A list of URLs').closest('button')!
    const advancedCard = screen.getByText('Advanced: URLs × proxies').closest('button')!
    expect(urlListCard.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
    expect(advancedCard.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2)
  })

  it('renders "Start blank" as a button, not plain text', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Start blank' })).toBeTruthy()
  })

  // a11y `label` — the cells SpinButton must have an accessible name.
  it('gives the cells spin control an accessible name', () => {
    setup()
    expect(screen.getByRole('spinbutton', { name: /number of cells/i })).toBeTruthy()
  })

  it('renders nothing when closed', () => {
    setup({ open: false })
    expect(screen.queryByText('Same URL across cells')).toBeNull()
  })
})
