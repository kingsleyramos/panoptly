import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExportWorkspaceDialog } from '../../../renderer/src/surfaces/ExportWorkspaceDialog'
import { mockPanoptly } from '../../setup'

// C4 — Export Workspace modal: tick which non-secret fields travel, then Export
// hands the selection to main (which prompts for the destination).
describe('ExportWorkspaceDialog (C4)', () => {
  it('offers a checkbox per exportable field, all ticked by default', () => {
    render(<ExportWorkspaceDialog open onClose={vi.fn()} />)
    expect(screen.getByRole('checkbox', { name: /Cell URLs/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Proxy endpoints/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Mobile emulation/ })).toBeChecked()
  })

  it('exports the current field selection via IPC and closes', () => {
    const onClose = vi.fn()
    render(<ExportWorkspaceDialog open onClose={onClose} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Proxy endpoints/ })) // untick
    fireEvent.click(screen.getByRole('button', { name: /Export/ }))
    expect(mockPanoptly.session.exportWorkspaceSelection).toHaveBeenCalledWith({
      urls: true,
      proxies: false,
      emulation: true,
    })
    expect(onClose).toHaveBeenCalled()
  })
})
