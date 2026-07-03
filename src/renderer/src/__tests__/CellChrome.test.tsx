import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CellChrome from '../cells/CellChrome'
import { mockPanoptly } from '../../../test-setup'
import type { CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

const nav: CellNavStatePayload = {
  slotIndex: 0,
  url: 'https://example.com',
  canGoBack: true,
  canGoForward: false,
  isLoading: false,
}
const directVerified: CellProxyVerifiedPayload = { slotIndex: 0, ip: '9.9.9.9', geo: '', dead: false, direct: true }

function base(over: Record<string, unknown> = {}): React.ComponentProps<typeof CellChrome> {
  return { slotIndex: 0, navState: nav, muted: false, hasProxy: false, ...over } as React.ComponentProps<typeof CellChrome>
}

describe('CellChrome (realigned to the design)', () => {
  it('renders the status dot, cell name, and the action row incl. back/forward nav', () => {
    render(<CellChrome {...base({ browserStatus: 'live' })} />)
    expect(screen.getByRole('img', { name: /browser status: live/i })).toBeTruthy()
    // No label / no frozen default → the slot number, unpadded ("1"), not the host.
    expect(screen.getByText('1')).toBeTruthy()
    for (const name of ['Go back', 'Go forward', 'Reload', 'Expand cell', 'Mute this cell', 'Park this cell', 'Close cell']) {
      expect(screen.getByRole('button', { name })).toBeTruthy()
    }
  })

  it('shows the frozen default name (position #) when there is no label', () => {
    render(<CellChrome {...base({ browserStatus: 'live', defaultName: '3' })} />)
    expect(screen.getByText('3')).toBeTruthy()
  })

  it("honours 'dash' mode for an unnamed cell (shows the en-dash, not the number)", () => {
    render(<CellChrome {...base({ browserStatus: 'live', defaultName: '3', newCellLabelMode: 'dash' })} />)
    expect(screen.getByText('–')).toBeTruthy()
    expect(screen.queryByText('3')).toBeNull()
  })

  it('shows the label / persona as the cell name when set', () => {
    render(<CellChrome {...base({ label: 'persona-ny-01' })} />)
    expect(screen.getByText('persona-ny-01')).toBeTruthy()
  })

  it('reload / mute / solo / park / close drive the per-cell IPC', () => {
    render(<CellChrome {...base({ slotIndex: 2 })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(mockPanoptly.cell.reload).toHaveBeenCalledWith(2, 'normal')
    fireEvent.click(screen.getByRole('button', { name: 'Mute this cell' }))
    expect(mockPanoptly.cell.setMuted).toHaveBeenCalledWith(2, true)
    fireEvent.click(screen.getByRole('button', { name: 'Expand cell' }))
    expect(mockPanoptly.cell.solo).toHaveBeenCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Park this cell' }))
    expect(mockPanoptly.cell.park).toHaveBeenCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Close cell' }))
    expect(mockPanoptly.cell.close).toHaveBeenCalledWith(2)
  })

  it('disables Reload when the renderer crashed', () => {
    render(<CellChrome {...base({ browserStatus: 'crashed' })} />)
    expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled()
  })

  it('flags a real-IP leak: amber by default, loud red under proxy enforcement', () => {
    // No proxy configured → no chrome leak badge at all; the footer's IP badge
    // (a separate component) already carries this, so the chrome doesn't repeat it.
    const { rerender } = render(<CellChrome {...base({ hasProxy: false, proxyVerified: directVerified })} />)
    expect(screen.queryByTitle(/no proxy/i)).toBeNull()
    // Proxy configured but exit IP == real IP (direct) → quiet amber LEAK,
    // enforcement off: copy points the user at enabling enforcement.
    rerender(<CellChrome {...base({ hasProxy: true, proxyVerified: directVerified })} />)
    expect(screen.getByTitle(/enable proxy enforcement/i)).toBeTruthy()
    // Enforcement on → loud red leak: copy states traffic is not being masked.
    rerender(<CellChrome {...base({ hasProxy: true, proxyVerified: directVerified, proxyEnforce: true })} />)
    expect(screen.getByTitle(/not being masked/i)).toBeTruthy()
  })

  it('does not render a session (PERSIST/EPHEMERAL) badge — it lives in Settings + the inspector', () => {
    render(<CellChrome {...base()} />)
    expect(screen.queryByText('PERSIST')).toBeNull()
    expect(screen.queryByText('EPHEMERAL')).toBeNull()
  })

  it('drops the off-design shield / overflow / LEADER controls', () => {
    render(<CellChrome {...base({ hasProxy: true })} />)
    expect(screen.queryByRole('button', { name: /re-verify proxy/i })).toBeNull()
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull()
    expect(screen.queryByText('LEADER')).toBeNull()
  })
})
