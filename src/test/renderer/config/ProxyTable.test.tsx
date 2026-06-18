import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ProxyTable, type ConfigRow } from '../../../renderer/src/config/ProxyTable'
import { setTableColumns } from '../../../renderer/src/lib/uiState'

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

const props = {
  rows: [row],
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
  cellStats: new Map<number, {ramMb: number; cpuPercent: number}>(),
}

beforeEach(() => localStorage.clear())

describe('ProxyTable columns', () => {
  it('shows all columns by default', () => {
    render(<ProxyTable {...props} />)
    expect(screen.getByText('Proxy')).toBeTruthy()
    expect(screen.getByText('IP / Geo')).toBeTruthy()
    expect(screen.getByText('Browser')).toBeTruthy()
  })

  it('hides a column that is persisted as hidden', () => {
    setTableColumns({ hidden: ['proxy'], widths: {} })
    render(<ProxyTable {...props} />)
    expect(screen.queryByText('Proxy')).toBeNull()
    // other columns remain
    expect(screen.getByText('IP / Geo')).toBeTruthy()
  })

  it('always keeps non-optional columns (# and Actions)', () => {
    setTableColumns({ hidden: ['num', 'actions', 'proxy'], widths: {} })
    render(<ProxyTable {...props} />)
    expect(screen.getByText('#')).toBeTruthy()
    expect(screen.getByText('Actions')).toBeTruthy()
  })

  it('hides the RAM/CPU stat columns by default', () => {
    render(<ProxyTable {...props} />)
    expect(screen.queryByText('RAM')).toBeNull()
    expect(screen.queryByText('CPU')).toBeNull()
  })

  it('shows RAM/CPU when not hidden, and renders per-cell values for live cells', () => {
    setTableColumns({ hidden: [], widths: {}, seededStats: true })
    const liveRow: ConfigRow = { ...row, live: true }
    render(
      <ProxyTable
        {...props}
        rows={[liveRow]}
        cellStats={new Map([[0, { ramMb: 123.7, cpuPercent: 4.25 }]])}
      />,
    )
    expect(screen.getByText('RAM')).toBeTruthy()
    expect(screen.getByText('CPU')).toBeTruthy()
    expect(screen.getByText('124 MB')).toBeTruthy()
    expect(screen.getByText('4.3%')).toBeTruthy()
  })

  it('renders columns in the persisted custom order (# first, Actions last)', () => {
    setTableColumns({ hidden: [], widths: {}, order: ['url', 'proxy', 'ipGeo', 'proxyStatus', 'browser'], seededStats: true })
    render(<ProxyTable {...props} />)
    const headers = Array.from(document.querySelectorAll('thead th')).map((th) =>
      (th.textContent ?? '').replace(/[^A-Za-z/#]/g, '').trim(),
    )
    expect(headers[0]).toBe('#')
    expect(headers[headers.length - 1]).toBe('Actions')
    expect(headers.indexOf('URL')).toBeLessThan(headers.indexOf('Proxy'))
  })
})
