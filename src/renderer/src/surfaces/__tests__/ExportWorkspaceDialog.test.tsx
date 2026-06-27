import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExportWorkspaceDialog } from '../ExportWorkspaceDialog'
import { mockPanoptly } from '../../../../test-setup'

// Export Workspace modal: tick which non-secret fields travel, then Export
// hands the selection to main (which prompts for the destination).
describe('ExportWorkspaceDialog (C4)', () => {
  it('offers a chip per exportable field, all ticked by default (incl. passwords)', () => {
    render(<ExportWorkspaceDialog open onClose={vi.fn()} />)
    for (const name of [/Nicknames/, /URLs/, /Proxies/, /Passwords/, /Emulation/, /Session mode/, /App settings/]) {
      expect(screen.getByRole('checkbox', { name })).toBeChecked()
    }
  })

  it('warns while passwords is ticked, and drops the warning when unticked', () => {
    render(<ExportWorkspaceDialog open onClose={vi.fn()} />)
    expect(screen.getByRole('alert')).toBeTruthy() // cleartext warning shown by default
    fireEvent.click(screen.getByRole('checkbox', { name: 'Passwords' })) // untick
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('exports the current field selection via IPC and closes', () => {
    const onClose = vi.fn()
    render(<ExportWorkspaceDialog open onClose={onClose} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Proxies (host:port)' })) // untick
    fireEvent.click(screen.getByRole('button', { name: /Export/ }))
    expect(mockPanoptly.session.exportWorkspaceSelection).toHaveBeenCalledWith({
      nicknames: true,
      urls: true,
      proxies: false,
      passwords: true,
      emulation: true,
      sessionMode: true,
      settings: true,
    })
    expect(onClose).toHaveBeenCalled()
  })

  it('in Save As mode, routes the selection to saveWorkspaceAsSelection', () => {
    const onClose = vi.fn()
    render(<ExportWorkspaceDialog open onClose={onClose} mode="saveAs" cellCount={3} />)
    fireEvent.click(screen.getByRole('button', { name: /Save As/ }))
    expect(mockPanoptly.session.saveWorkspaceAsSelection).toHaveBeenCalled()
    expect(mockPanoptly.session.exportWorkspaceSelection).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })
})
