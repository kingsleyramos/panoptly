import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ProxyTable, proxyStatusLabelFor, type ConfigRow } from '../../../renderer/src/config/ProxyTable'
import type { TableColumnPrefs } from '../../../renderer/src/lib/uiState'

const row: ConfigRow = {
  i: 0,
  live: false,
  muted: false,
  status: null,
  currentUrl: '',
  rawProxy: '',
  hasProxy: false,
  label: '',
  parsedProxy: null,
  edited: false,
  displayUrl: '',
  proxyStatusKey: '',
  geoKey: '',
  browserStatusKey: '',
  urlKey: '',
}

// Default view: stat columns (ram/cpu) hidden, everything else shown.
const defaultPrefs: TableColumnPrefs = { hidden: ['ram', 'cpu'], widths: {}, seededStats: true }

function renderTable(overrides: { prefs?: TableColumnPrefs; rows?: ConfigRow[]; totalSlots?: number; onClearFilters?: () => void; onTableColumnsChange?: () => void; cellStats?: Map<number, { ramMb: number; cpuPercent: number }>; commitProxy?: (i: number, raw: string) => void } = {}): void {
  const props = {
    rows: overrides.rows ?? [row],
    totalSlots: overrides.totalSlots ?? 1,
    onClearFilters: overrides.onClearFilters,
    sortCol: '#' as const,
    sortDir: 'asc' as const,
    onSort: vi.fn(),
    hoveredSlot: null,
    onHoverSlot: vi.fn(),
    showProxyLabels: false,
    setLabelValues: vi.fn(),
    setProxyValues: vi.fn(),
    setUrlValues: vi.fn(),
    scheduleVerify: vi.fn(),
    commitProxy: overrides.commitProxy ?? vi.fn(),
    commitUrl: vi.fn(),
    urlEditing: new Map<number, string>(),
    setUrlEditing: vi.fn(),
    onCloseCell: vi.fn(),
    soloedSlot: null,
    cellStats: overrides.cellStats ?? new Map<number, { ramMb: number; cpuPercent: number }>(),
    tableColumns: overrides.prefs ?? defaultPrefs,
    onTableColumnsChange: overrides.onTableColumnsChange ?? vi.fn(),
  }
  render(<ProxyTable {...props} />)
}

function headerLabels(): string[] {
  return Array.from(document.querySelectorAll('thead th')).map((th) =>
    (th.textContent ?? '').replace(/[^A-Za-z/#]/g, '').trim(),
  )
}

describe('proxyStatusLabelFor (#15 — edited proxy clears stale "Verified")', () => {
  const base = { hasProxy: true, edited: false, proxyValid: true, verified: false, dead: false, live: true, deadLabel: 'Timed out' }

  it('shows "Verified" for a launched, verified proxy', () => {
    expect(proxyStatusLabelFor({ ...base, verified: true })).toBe('Verified')
  })

  it('replaces stale "Verified" with "Edited — relaunch to apply" once the field is edited', () => {
    expect(proxyStatusLabelFor({ ...base, verified: true, edited: true })).toBe('Edited — relaunch to apply')
  })

  it('shows "Invalid format" when the edited value no longer parses', () => {
    expect(proxyStatusLabelFor({ ...base, verified: true, edited: true, proxyValid: false })).toBe('Invalid format')
  })

  it('still surfaces the dead reason for a launched (un-edited) dead proxy', () => {
    expect(proxyStatusLabelFor({ ...base, verified: true, dead: true })).toBe('Timed out')
  })

  it('shows "No proxy" / "Checking…" for the empty + pending cases', () => {
    expect(proxyStatusLabelFor({ ...base, hasProxy: false })).toBe('No proxy')
    expect(proxyStatusLabelFor({ ...base })).toBe('Checking…')
  })
})

// M12 — editing a live cell's proxy is a pending state: the running session keeps
// the old proxy until a relaunch. Make that actionable in place — a clear remedy
// label, an Enter hint on the field, and an inline Relaunch button on the row.
describe('M12 — edited live row applies in place', () => {
  const editedLive: ConfigRow = {
    ...row,
    i: 0,
    live: true,
    status: 'live',
    hasProxy: true,
    rawProxy: '1.2.3.4:8080',
    parsedProxy: { host: '1.2.3.4', port: 8080, raw: '1.2.3.4:8080', valid: true },
    edited: true,
    proxyStatusKey: 'verified',
    browserStatusKey: 'live',
    displayUrl: 'https://example.com',
  }

  it('labels the pending edit with the remedy and offers an inline Relaunch that applies it', () => {
    const commitProxy = vi.fn()
    renderTable({ rows: [editedLive], commitProxy })
    expect(screen.getByText('Edited — relaunch to apply')).toBeTruthy()
    const relaunch = screen.getByRole('button', { name: /apply the edited proxy/i })
    fireEvent.click(relaunch)
    expect(commitProxy).toHaveBeenCalledWith(0, '1.2.3.4:8080')
  })

  it('does not offer the inline Relaunch on an un-edited live row', () => {
    renderTable({ rows: [{ ...editedLive, edited: false }] })
    expect(screen.queryByRole('button', { name: /apply the edited proxy/i })).toBeNull()
  })

  it('hints that Enter relaunches the live cell with the edited proxy', () => {
    renderTable({ rows: [editedLive] })
    const input = screen.getByLabelText('Cell 1 proxy') as HTMLInputElement
    expect(input.title).toMatch(/Enter.*to relaunch/i)
  })
})

describe('ProxyTable columns', () => {
  it('shows the standard columns by default', () => {
    renderTable()
    expect(screen.getByText('Proxy')).toBeTruthy()
    // Exit IP and Location are separate columns (C4).
    expect(screen.getByText('Exit IP')).toBeTruthy()
    expect(screen.getByText('Location')).toBeTruthy()
    expect(screen.getByText('Browser')).toBeTruthy()
  })

  it('hides a column marked hidden in prefs', () => {
    renderTable({ prefs: { hidden: ['proxy', 'ram', 'cpu'], widths: {}, seededStats: true } })
    expect(screen.queryByText('Proxy')).toBeNull()
    expect(screen.getByText('Exit IP')).toBeTruthy()
    expect(screen.getByText('Location')).toBeTruthy()
  })

  it('always keeps non-optional columns (# and Actions)', () => {
    renderTable({ prefs: { hidden: ['num', 'actions', 'proxy', 'ram', 'cpu'], widths: {}, seededStats: true } })
    expect(screen.getByText('#')).toBeTruthy()
    expect(screen.getByText('Actions')).toBeTruthy()
  })

  it('hides the RAM/CPU stat columns by default', () => {
    renderTable()
    expect(screen.queryByText('RAM')).toBeNull()
    expect(screen.queryByText('CPU')).toBeNull()
  })

  it('shows RAM/CPU when not hidden, and renders per-cell values for live cells', () => {
    renderTable({
      prefs: { hidden: [], widths: {}, seededStats: true },
      rows: [{ ...row, live: true }],
      cellStats: new Map([[0, { ramMb: 123.7, cpuPercent: 4.25 }]]),
    })
    expect(screen.getByText('RAM')).toBeTruthy()
    expect(screen.getByText('CPU')).toBeTruthy()
    expect(screen.getByText('124 MB')).toBeTruthy()
    expect(screen.getByText('4.3%')).toBeTruthy()
  })

  // #12 — the "#" column shows a 1-based cell number (slot 0 reads as "1") so it
  // matches the cell aria-names ("Launch cell 1") and the mirror tooltip.
  it('numbers the first slot as 1, not 0 (1-based, user-facing)', () => {
    renderTable({ rows: [{ ...row, i: 0 }, { ...row, i: 1 }] })
    const numCells = Array.from(document.querySelectorAll('tbody tr td:first-child')).map(
      (td) => (td.textContent ?? '').trim(),
    )
    expect(numCells).toEqual(['1', '2'])
  })

  // #24 — a filtered-to-zero table must show an empty-state with a one-click
  // escape, not a blank body that reads as broken.
  it('shows a "no matches" empty state with a Clear filters action when filtered to zero', () => {
    const onClearFilters = vi.fn()
    renderTable({ rows: [], totalSlots: 6, onClearFilters })
    expect(screen.getByText(/no slots match/i)).toBeTruthy()
    const clear = screen.getByRole('button', { name: /clear filters/i })
    fireEvent.click(clear)
    expect(onClearFilters).toHaveBeenCalled()
  })

  // #30 — status labels are informational, not actionable; they must not add
  // tab stops (~60 of them at a 5×6 grid, before the real inputs/actions).
  it('does not put status labels in the tab order', () => {
    renderTable({ rows: [{ ...row, hasProxy: true, proxyStatusKey: 'verified', browserStatusKey: 'live' }] })
    expect(document.querySelectorAll('tbody [tabindex="0"]').length).toBe(0)
  })

  // a11y aria-prohibited-attr — the status indicators get an aria-label from the
  // tooltip, so they must carry role="img" (aria-label is prohibited on a bare
  // span/div with no role).
  it('marks the status indicators role="img" so their tooltip label is valid', () => {
    renderTable({ rows: [{ ...row, live: true, hasProxy: true, proxyStatusKey: 'verified', browserStatusKey: 'live' }] })
    expect(document.querySelectorAll('tbody [role="img"]').length).toBeGreaterThanOrEqual(2)
  })

  // #40 — column resize is no longer pointer-only: each handle is a labelled,
  // focusable separator that resizes with the arrow keys.
  it('exposes column resize handles as keyboard-operable separators', () => {
    const onTableColumnsChange = vi.fn()
    renderTable({ onTableColumnsChange })
    const handles = document.querySelectorAll('thead [role="separator"]')
    expect(handles.length).toBeGreaterThan(0)
    const h = handles[0] as HTMLElement
    expect(h.getAttribute('tabindex')).toBe('0')
    expect(h.getAttribute('aria-label')).toMatch(/resize/i)
    fireEvent.keyDown(h, { key: 'ArrowRight' })
    expect(onTableColumnsChange).toHaveBeenCalled()
  })

  it('renders columns in the persisted custom order (# first, Actions last)', () => {
    renderTable({
      prefs: { hidden: ['ram', 'cpu'], widths: {}, order: ['url', 'proxy', 'ip', 'geo', 'proxyStatus', 'browser'], seededStats: true },
    })
    const headers = headerLabels()
    expect(headers[0]).toBe('#')
    expect(headers[headers.length - 1]).toBe('Actions')
    expect(headers.indexOf('URL')).toBeLessThan(headers.indexOf('Proxy'))
  })
})
