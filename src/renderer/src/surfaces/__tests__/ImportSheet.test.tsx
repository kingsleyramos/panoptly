import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImportSheet } from '../ImportSheet'
import '../../../../test-setup'

function renderSheet(): void {
  render(
    <ImportSheet
      open
      onClose={vi.fn()}
      gridRows={2}
      gridCols={2}
      existingCells={[]}
      onApply={vi.fn()}
    />,
  )
}

// LAUNCH-01: the ⇊ button fills a column's first line down to every row so one
// URL / proxy can span all cells (the sheet is strict-by-line otherwise).
describe('ImportSheet — broadcast (⇊)', () => {
  it('fills the URL column first line down to match the proxy row count', () => {
    renderSheet()
    // 3 proxies → 3 rows; 1 URL.
    fireEvent.change(screen.getByRole('textbox', { name: 'Proxies' }), {
      target: { value: 'p1.io:1\np2.io:2\np3.io:3' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'URLs' }), { target: { value: 'a.com' } })

    fireEvent.click(screen.getByRole('button', { name: 'Apply the first line to all rows (URLs)' }))

    expect((screen.getByRole('textbox', { name: 'URLs' }) as HTMLTextAreaElement).value).toBe('a.com\na.com\na.com')
  })

  it('disables the ⇊ button when the column is empty', () => {
    renderSheet()
    fireEvent.change(screen.getByRole('textbox', { name: 'Proxies' }), { target: { value: 'p1\np2' } })
    // URLs empty → its broadcast is disabled.
    expect(screen.getByRole('button', { name: 'Apply the first line to all rows (URLs)' })).toBeDisabled()
  })

  it('has no broadcast button on the Labels column', () => {
    renderSheet()
    expect(screen.queryByRole('button', { name: 'Apply the first line to all rows (Labels)' })).toBeNull()
  })
})
