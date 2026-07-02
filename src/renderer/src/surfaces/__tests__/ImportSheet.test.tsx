import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ImportSheet } from '../ImportSheet'
import type { LaunchPreset } from '../../../../shared/types'
import '../../../../test-setup'

function renderSheet(over: Partial<Parameters<typeof ImportSheet>[0]> = {}): void {
  render(
    <ImportSheet
      open
      onClose={vi.fn()}
      gridRows={2}
      gridCols={2}
      existingCells={[]}
      onApply={vi.fn()}
      {...over}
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

// NAV-01: the sheet is the one place presets are created (Save as preset…) and a
// convenient place to reload one (Load preset ▾) mid-edit. A preset clicked in the
// rail arrives as `initialPreset` and pre-fills the columns.
describe('ImportSheet — launch presets', () => {
  beforeEach(() => vi.clearAllMocks())

  it('pre-fills all three columns from initialPreset', () => {
    const preset: LaunchPreset = { id: 'p1', name: 'Set A', labels: 'L1\nL2', urls: 'U1\nU2', proxies: 'P1\nP2' }
    renderSheet({ initialPreset: preset })
    expect((screen.getByRole('textbox', { name: 'Labels' }) as HTMLTextAreaElement).value).toBe('L1\nL2')
    expect((screen.getByRole('textbox', { name: 'URLs' }) as HTMLTextAreaElement).value).toBe('U1\nU2')
    expect((screen.getByRole('textbox', { name: 'Proxies' }) as HTMLTextAreaElement).value).toBe('P1\nP2')
  })

  it('disables "Save as preset…" until there is something to save', () => {
    renderSheet()
    expect(screen.getByRole('button', { name: 'Save as preset…' })).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'URLs' }), { target: { value: 'a.com' } })
    expect(screen.getByRole('button', { name: 'Save as preset…' })).not.toBeDisabled()
  })

  it('disables "Load preset" when no presets exist', () => {
    renderSheet()
    expect(screen.getByRole('button', { name: /Load preset/ })).toBeDisabled()
  })

  it('saving a preset forwards the current columns under the typed name', () => {
    renderSheet()
    fireEvent.change(screen.getByRole('textbox', { name: 'URLs' }), { target: { value: 'a.com\nb.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save as preset…' }))
    // Now in name-entry mode: type a name and confirm.
    fireEvent.change(screen.getByRole('textbox', { name: 'Preset name' }), { target: { value: 'Two sites' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save preset' }))
    expect(window.panoptly.preset.save).toHaveBeenCalledWith('Two sites', '', 'a.com\nb.com', '')
  })

  it('does not save a blank preset name', () => {
    renderSheet()
    fireEvent.change(screen.getByRole('textbox', { name: 'URLs' }), { target: { value: 'a.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save as preset…' }))
    // "Save preset" is disabled while the name is blank.
    expect(screen.getByRole('button', { name: 'Save preset' })).toBeDisabled()
    expect(window.panoptly.preset.save).not.toHaveBeenCalled()
  })
})
