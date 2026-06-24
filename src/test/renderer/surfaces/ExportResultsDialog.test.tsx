import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ExportResultsDialog } from '../../../renderer/src/surfaces/ExportResultsDialog'

// C4 — Export Results modal: pick columns + format, then Save to file (clipboard
// was dropped — a full table is too large). The write itself is delegated via
// onExport (ConfigPanel owns the row data).
describe('ExportResultsDialog (C4)', () => {
  it('offers a checkbox per column and the file-format choices', () => {
    render(<ExportResultsDialog open onClose={vi.fn()} onExport={vi.fn()} />)
    expect(screen.getByRole('checkbox', { name: /Exit IP/ })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: /Location/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /CSV/ })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /TSV/ })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /JSON/ })).toBeTruthy()
  })

  it('exports the chosen columns + format and closes', () => {
    const onExport = vi.fn()
    const onClose = vi.fn()
    render(<ExportResultsDialog open onClose={onClose} onExport={onExport} />)
    fireEvent.click(screen.getByRole('checkbox', { name: /Slot/ })) // drop Slot
    fireEvent.click(screen.getByRole('radio', { name: /TSV/ }))
    fireEvent.click(screen.getByRole('button', { name: /Save to file/ }))

    expect(onExport).toHaveBeenCalledTimes(1)
    const spec = onExport.mock.calls[0][0]
    expect(spec.format).toBe('tsv')
    expect(spec.columns).not.toContain('slot')
    expect(spec.columns).toContain('ip')
    expect(onClose).toHaveBeenCalled()
  })

  it('disables Save when no columns are selected', () => {
    render(<ExportResultsDialog open onClose={vi.fn()} onExport={vi.fn()} />)
    // The kit Checkbox is a Radix <button role="checkbox" aria-checked>, not a
    // native <input>, so read aria-checked rather than .checked.
    for (const cb of screen.getAllByRole('checkbox')) {
      if (cb.getAttribute('aria-checked') === 'true') fireEvent.click(cb)
    }
    expect(screen.getByRole('button', { name: /Save to file/ })).toBeDisabled()
  })
})
