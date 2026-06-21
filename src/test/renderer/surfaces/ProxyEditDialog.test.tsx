import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ProxyEditDialog } from '../../../renderer/src/surfaces/ProxyEditDialog'

// M5 — recover a failed cell's proxy in place (no trip to the Advanced table):
// pre-fill the current proxy, edit it, Save relaunches the cell through it.
describe('ProxyEditDialog (M5 — edit a proxy in place)', () => {
  it('pre-fills the current proxy and applies an edited valid value', () => {
    const onApply = vi.fn()
    const onClose = vi.fn()
    render(<ProxyEditDialog open slotIndex={0} currentProxy="1.2.3.4:8080" onApply={onApply} onClose={onClose} />)
    const input = screen.getByLabelText('Proxy for cell 1') as HTMLInputElement
    expect(input.value).toBe('1.2.3.4:8080')
    fireEvent.change(input, { target: { value: 'user:pass@5.6.7.8:9090' } })
    fireEvent.click(screen.getByRole('button', { name: /save & relaunch/i }))
    expect(onApply).toHaveBeenCalledWith('user:pass@5.6.7.8:9090')
    expect(onClose).toHaveBeenCalled()
  })

  it('disables Save for an invalid / empty proxy', () => {
    render(<ProxyEditDialog open slotIndex={2} currentProxy="" onApply={vi.fn()} onClose={vi.fn()} />)
    const save = screen.getByRole('button', { name: /save & relaunch/i })
    expect(save).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Proxy for cell 3'), { target: { value: 'not a proxy' } })
    expect(save).toBeDisabled()
  })
})
