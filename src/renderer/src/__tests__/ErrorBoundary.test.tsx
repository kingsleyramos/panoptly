import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '../ErrorBoundary'
import { mockPanoptly } from '../../../test-setup'

function Bomb(): JSX.Element {
  throw new Error('test render error')
}

describe('ErrorBoundary (OBS-R1, OBS-R3)', () => {
  beforeEach(() => {
    // Suppress React's built-in console.error for caught render errors
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('renders children normally when no error occurs', () => {
    render(
      <ErrorBoundary>
        <span>healthy content</span>
      </ErrorBoundary>,
    )
    expect(screen.getByText('healthy content')).toBeTruthy()
  })

  it('renders the default fallback when a child throws', () => {
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByText(/something went wrong/i)).toBeTruthy()
  })

  it('renders a custom fallback when one is provided', () => {
    render(
      <ErrorBoundary fallback={<p>custom fallback ui</p>}>
        <Bomb />
      </ErrorBoundary>,
    )
    expect(screen.getByText('custom fallback ui')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('forwards the error to window.panoptly.reportError on catch', () => {
    render(
      <ErrorBoundary region="test-region">
        <Bomb />
      </ErrorBoundary>,
    )
    expect(mockPanoptly.reportError).toHaveBeenCalledOnce()
    const [msg, stack] = mockPanoptly.reportError.mock.calls[0] as [string, string]
    expect(msg).toContain('[test-region]')
    expect(msg).toContain('test render error')
    expect(stack).toContain('test render error')
  })

  it('uses "root" as the default region label', () => {
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    )
    const [msg] = mockPanoptly.reportError.mock.calls[0] as [string]
    expect(msg).toContain('[root]')
  })
})
