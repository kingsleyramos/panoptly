import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProxyTable, type ConfigRow } from '../../../renderer/src/config/ProxyTable'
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
  displayUrl: '',
  proxyStatusKey: '',
  geoKey: '',
  browserStatusKey: '',
  urlKey: '',
}

// Default view: stat columns (ram/cpu) hidden, everything else shown.
const defaultPrefs: TableColumnPrefs = { hidden: ['ram', 'cpu'], widths: {}, seededStats: true }

function renderTable(overrides: { prefs?: TableColumnPrefs; rows?: ConfigRow[]; cellStats?: Map<number, { ramMb: number; cpuPercent: number }> } = {}): void {
  const props = {
    rows: overrides.rows ?? [row],
    totalSlots: 1,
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
    commitProxy: vi.fn(),
    commitUrl: vi.fn(),
    urlEditing: new Map<number, string>(),
    setUrlEditing: vi.fn(),
    onCloseCell: vi.fn(),
    soloedSlot: null,
    cellStats: overrides.cellStats ?? new Map<number, { ramMb: number; cpuPercent: number }>(),
    tableColumns: overrides.prefs ?? defaultPrefs,
    onTableColumnsChange: vi.fn(),
  }
  render(<ProxyTable {...props} />)
}

function headerLabels(): string[] {
  return Array.from(document.querySelectorAll('thead th')).map((th) =>
    (th.textContent ?? '').replace(/[^A-Za-z/#]/g, '').trim(),
  )
}

describe('ProxyTable columns', () => {
  it('shows the standard columns by default', () => {
    renderTable()
    expect(screen.getByText('Proxy')).toBeTruthy()
    expect(screen.getByText('IP / Geo')).toBeTruthy()
    expect(screen.getByText('Browser')).toBeTruthy()
  })

  it('hides a column marked hidden in prefs', () => {
    renderTable({ prefs: { hidden: ['proxy', 'ram', 'cpu'], widths: {}, seededStats: true } })
    expect(screen.queryByText('Proxy')).toBeNull()
    expect(screen.getByText('IP / Geo')).toBeTruthy()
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

  it('renders columns in the persisted custom order (# first, Actions last)', () => {
    renderTable({
      prefs: { hidden: ['ram', 'cpu'], widths: {}, order: ['url', 'proxy', 'ipGeo', 'proxyStatus', 'browser'], seededStats: true },
    })
    const headers = headerLabels()
    expect(headers[0]).toBe('#')
    expect(headers[headers.length - 1]).toBe('Actions')
    expect(headers.indexOf('URL')).toBeLessThan(headers.indexOf('Proxy'))
  })
})
