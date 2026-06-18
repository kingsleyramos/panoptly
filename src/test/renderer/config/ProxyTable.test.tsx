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
})
