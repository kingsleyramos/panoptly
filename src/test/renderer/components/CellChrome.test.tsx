import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import CellChrome from '../../../renderer/src/CellChrome'
import { mockPanoptly } from '../../setup'
import type { CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

const nav: CellNavStatePayload = {
  slotIndex: 0,
  url: 'https://example.com',
  canGoBack: true,
  canGoForward: false,
  isLoading: false,
}
const verified: CellProxyVerifiedPayload = { slotIndex: 0, ip: '1.2.3.4', geo: 'Los Angeles', dead: false }

function base(over: Record<string, unknown> = {}): React.ComponentProps<typeof CellChrome> {
  return { slotIndex: 0, navState: nav, muted: false, hasProxy: false, ...over } as React.ComponentProps<typeof CellChrome>
}

describe('CellChrome (redesigned header)', () => {
  it('renders the status dot, cell name, and core actions', () => {
    render(<CellChrome {...base({ browserStatus: 'live' })} />)
    expect(screen.getByRole('img', { name: /browser status: live/i })).toBeTruthy()
    expect(screen.getByText('example.com')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Close cell' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'More actions' })).toBeTruthy()
  })

  it('reload / mute / solo / close drive the per-cell IPC', () => {
    render(<CellChrome {...base({ slotIndex: 2 })} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(mockPanoptly.cell.reload).toHaveBeenCalledWith(2, 'normal')
    fireEvent.click(screen.getByRole('button', { name: 'Mute this cell' }))
    expect(mockPanoptly.cell.setMuted).toHaveBeenCalledWith(2, true)
    fireEvent.click(screen.getByRole('button', { name: 'Solo cell' }))
    expect(mockPanoptly.cell.solo).toHaveBeenCalledWith(2)
    fireEvent.click(screen.getByRole('button', { name: 'Close cell' }))
    expect(mockPanoptly.cell.close).toHaveBeenCalledWith(2)
  })

  it('disables Reload when the renderer crashed (Relaunch is the recovery)', () => {
    render(<CellChrome {...base({ browserStatus: 'crashed' })} />)
    expect(screen.getByRole('button', { name: 'Reload' })).toBeDisabled()
  })

  it('offers a per-cell re-verify only when a proxy is set', () => {
    const { rerender } = render(<CellChrome {...base({ slotIndex: 3, hasProxy: true, proxyVerified: verified })} />)
    fireEvent.click(screen.getByRole('button', { name: /re-verify proxy/i }))
    expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(3)
    rerender(<CellChrome {...base({ hasProxy: false })} />)
    expect(screen.queryByRole('button', { name: /re-verify proxy/i })).toBeNull()
  })

  it('shows LEADER for the leader and a SYNC promote button for followers', () => {
    const onMakeLeader = vi.fn()
    const { rerender } = render(<CellChrome {...base({ mirroring: true, isLeader: true })} />)
    expect(screen.getByText('LEADER')).toBeTruthy()
    rerender(<CellChrome {...base({ slotIndex: 3, mirroring: true, isLeader: false, onMakeLeader })} />)
    fireEvent.click(screen.getByRole('button', { name: /make cell 4 the mirror leader/i }))
    expect(onMakeLeader).toHaveBeenCalled()
  })

  it('renders no mirror indicator when not mirroring', () => {
    render(<CellChrome {...base({ mirroring: false })} />)
    expect(screen.queryByText('LEADER')).toBeNull()
  })
})
