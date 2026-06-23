import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MissingCredsDialog } from '../../../renderer/src/surfaces/MissingCredsDialog'
import { mockPanoptly } from '../../setup'
import type { ProxyCredNeed } from '../../../shared/types'

const needs: ProxyCredNeed[] = [
  { host: '1.2.3.4', port: 8080, username: 'alice' },
  { host: '5.6.7.8', port: 9000, username: 'bob' },
]

describe('MissingCredsDialog (#A — re-enter shared-workspace passwords)', () => {
  it('renders nothing when there are no needs', () => {
    render(<MissingCredsDialog needs={[]} onClose={vi.fn()} />)
    expect(screen.queryByText(/re-enter proxy passwords/i)).toBeNull()
  })

  it('lists each endpoint and saves entered passwords to the keychain', async () => {
    const onClose = vi.fn()
    render(<MissingCredsDialog needs={needs} onClose={onClose} />)
    expect(screen.getByText('alice@1.2.3.4:8080')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Password for alice@1.2.3.4:8080'), { target: { value: 'pw-a' } })
    fireEvent.click(screen.getByRole('button', { name: /save passwords/i }))

    await waitFor(() =>
      expect(mockPanoptly.proxy.setCred).toHaveBeenCalledWith('1.2.3.4', 8080, 'alice', 'pw-a'),
    )
    // bob left blank → not stored
    expect(mockPanoptly.proxy.setCred).not.toHaveBeenCalledWith('5.6.7.8', 9000, 'bob', expect.anything())
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('Skip closes without storing anything', () => {
    const onClose = vi.fn()
    render(<MissingCredsDialog needs={needs} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: /skip/i }))
    expect(mockPanoptly.proxy.setCred).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('disables Save until at least one password is entered', () => {
    render(<MissingCredsDialog needs={needs} onClose={vi.fn()} />)
    expect(screen.getByRole('button', { name: /save passwords/i })).toBeDisabled()
  })

  // N23 — when there's no OS credential store, re-entered passwords won't persist;
  // warn here (the moment they matter), not as a blocking startup toast. The
  // wording avoids "keychain" (N33 — Apple trademark, wrong on Windows).
  it('warns when no credential store is available, without the "keychain" trademark', () => {
    render(<MissingCredsDialog needs={needs} credStoreUnavailable onClose={vi.fn()} />)
    const warn = screen.getByText(/no system credential store is available/i)
    expect(warn).toBeTruthy()
    expect(warn.textContent?.toLowerCase()).not.toContain('keychain')
  })

  it('shows no credential-store warning when one is available', () => {
    render(<MissingCredsDialog needs={needs} credStoreUnavailable={false} onClose={vi.fn()} />)
    expect(screen.queryByText(/no system credential store/i)).toBeNull()
  })
})
