import type React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TableView } from '../TableView'
import { EMPTY_FILTER } from '../filter'
import { mockPanoptly } from '../../../../test-setup'
import type {
  CellInfo,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
} from '../../../../shared/types'

const CELL: CellInfo = {
  slotIndex: 0,
  state: 'live',
  status: 'live',
  label: 'persona-ny',
  proxy: { host: 'gw.io', port: 8080, raw: 'gw.io:8080', valid: true },
  muted: false,
  persistent: true,
}
const NAV: CellNavStatePayload = {
  slotIndex: 0,
  url: 'https://example.com/dash',
  canGoBack: false,
  canGoForward: false,
  isLoading: false,
}

function renderTable(selectMode = false): void {
  render(
    <TableView
      selectMode={selectMode}
      totalSlots={1}
      cells={[CELL]}
      navStates={new Map([[0, NAV]])}
      proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
      cellStats={new Map()}
      filterText=""
      filter={EMPTY_FILTER}
      onClearFilter={() => {}}
      hoveredSlot={null}
      onHoverSlot={() => {}}
      soloedSlot={null}
      onSelectCell={() => {}}
    />,
  )
}

// Inline-edit Label / Proxy / URL (interaction-map §7).
describe('TableView — inline cell editing', () => {
  it('renames the cell label via the Label cell (CELL_SET_LABEL)', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Label for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Label for cell 1' })
    fireEvent.change(input, { target: { value: 'renamed-01' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.setLabel).toHaveBeenCalledWith(0, 'renamed-01')
  })

  it('relaunches with a new proxy via the Proxy cell', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Proxy for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Proxy for cell 1' })
    fireEvent.change(input, { target: { value: 'new.gw:9000' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.launch).toHaveBeenCalledWith(0, 'new.gw:9000', 'https://example.com/dash', false)
  })

  it('accepts a username+password proxy and relaunches with it', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Proxy for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Proxy for cell 1' })
    fireEvent.change(input, { target: { value: 'socks5://u:p@gw.io:8080' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.launch).toHaveBeenCalledWith(0, 'socks5://u:p@gw.io:8080', 'https://example.com/dash', false)
  })

  it('shows the proxy with its username (redacted line) so edits keep credentials', () => {
    render(
      <TableView
        selectMode={false}
        totalSlots={1}
        cells={[{ ...CELL, proxy: { host: 'gw.io', port: 8080, username: 'acct-7', raw: 'acct-7@gw.io:8080', valid: true } }]}
        navStates={new Map([[0, NAV]])}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
      />,
    )
    // The Proxy cell shows the username (never bare host:port that would drop it).
    expect(screen.getByText('acct-7@gw.io:8080')).toBeTruthy()
  })

  it('navigates the cell via the URL cell (loadUrl)', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'URL for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'URL for cell 1' })
    fireEvent.change(input, { target: { value: 'https://other.test' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.loadUrl).toHaveBeenCalledWith(0, 'https://other.test')
  })

  it('prepends https:// to a schemeless URL before loading', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'URL for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'URL for cell 1' })
    fireEvent.change(input, { target: { value: 'kingsleyramos.com' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.loadUrl).toHaveBeenCalledWith(0, 'https://kingsleyramos.com')
  })

  it('commits a URL on blur, not only on Enter (clicking away must apply the edit)', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'URL for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'URL for cell 1' })
    fireEvent.change(input, { target: { value: 'https://blur.test' } })
    fireEvent.blur(input)
    expect(mockPanoptly.cell.loadUrl).toHaveBeenCalledWith(0, 'https://blur.test')
  })

  it('cancels on Escape without firing IPC', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Label for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Label for cell 1' })
    fireEvent.change(input, { target: { value: 'discarded' } })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(mockPanoptly.cell.setLabel).not.toHaveBeenCalledWith(0, 'discarded')
  })
})

// A not-yet-launched placeholder cell (idle, no browser) must route its URL /
// proxy edits through setPlaceholder — loadUrl/relaunch no-op with no browser,
// which read to the user as "typing a URL in the table does nothing".
describe('TableView — inline editing on a placeholder (idle) cell', () => {
  const PLACEHOLDER: CellInfo = {
    slotIndex: 0,
    state: 'placeholder',
    status: 'idle',
    label: 'cell-1',
    muted: false,
    persistent: true,
  }
  function renderPlaceholder(): void {
    render(
      <TableView
        selectMode={false}
        totalSlots={1}
        cells={[PLACEHOLDER]}
        navStates={new Map<number, CellNavStatePayload>()}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
      />,
    )
  }

  it('sets the URL via setPlaceholder (which launches it), not loadUrl', () => {
    renderPlaceholder()
    fireEvent.click(screen.getByRole('button', { name: 'URL for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'URL for cell 1' })
    fireEvent.change(input, { target: { value: 'kingsleyramos.dev' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.setPlaceholder).toHaveBeenCalledWith({ slotIndex: 0, url: 'https://kingsleyramos.dev' })
    expect(mockPanoptly.cell.loadUrl).not.toHaveBeenCalled()
  })

  it('stores the proxy via setPlaceholder (no blank-browser launch), not launch', () => {
    renderPlaceholder()
    fireEvent.click(screen.getByRole('button', { name: 'Proxy for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Proxy for cell 1' })
    fireEvent.change(input, { target: { value: 'u:p@gw.io:8080' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(mockPanoptly.cell.setPlaceholder).toHaveBeenCalledWith({ slotIndex: 0, proxyLine: 'u:p@gw.io:8080' })
    expect(mockPanoptly.cell.launch).not.toHaveBeenCalled()
  })
})

// The # column is a 1-based POSITION (spreadsheet row number), not the slot index:
// closing a cell renumbers the rest with no gaps.
describe('TableView — # is positional', () => {
  it('numbers rows 1..N by position regardless of slot index', () => {
    const cells: CellInfo[] = [
      { slotIndex: 3, state: 'live', status: 'live', hasProxy: false, muted: false } as CellInfo,
      { slotIndex: 7, state: 'live', status: 'live', hasProxy: false, muted: false } as CellInfo,
    ]
    render(
      <TableView
        selectMode={false}
        totalSlots={8}
        cells={cells}
        navStates={new Map([
          [3, { slotIndex: 3, url: 'https://a.test', canGoBack: false, canGoForward: false, isLoading: false }],
          [7, { slotIndex: 7, url: 'https://b.test', canGoBack: false, canGoForward: false, isLoading: false }],
        ])}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
      />,
    )
    // Slot indices are 3 and 7, but the # column shows positions 1 and 2.
    expect(screen.getByText('1')).toBeTruthy()
    expect(screen.getByText('2')).toBeTruthy()
    expect(screen.queryByText('4')).toBeNull() // would be slot 3 + 1 under the old scheme
    expect(screen.queryByText('8')).toBeNull() // would be slot 7 + 1
  })
})

// A failed navigation reads as "error" (not "dead"), and Result reflects the real
// outcome — the HTTP code for a 4xx/5xx, a dash for a net-level failure — never a
// stale 200.
describe('TableView — failed cell status + result', () => {
  function renderOne(cell: CellInfo, nav: CellNavStatePayload): void {
    render(
      <TableView
        selectMode={false}
        totalSlots={1}
        cells={[cell]}
        navStates={new Map([[0, nav]])}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
      />,
    )
  }

  it('labels a net-level failure "error" and shows a dash for Result (no stale 200)', () => {
    renderOne(
      { slotIndex: 0, state: 'live', status: 'dead', hasProxy: false, muted: false, loadError: { code: -105, description: 'NAME_NOT_RESOLVED' } } as CellInfo,
      { slotIndex: 0, url: 'http://bogus.invalid', canGoBack: false, canGoForward: false, isLoading: false, httpStatus: 200 },
    )
    expect(screen.getByText('error')).toBeTruthy()
    expect(screen.queryByText('dead')).toBeNull()
    expect(screen.queryByText('200')).toBeNull() // the stale nav status must not show
  })

  it('shows the real HTTP code as Result for a 4xx/5xx failure', () => {
    renderOne(
      { slotIndex: 0, state: 'live', status: 'dead', hasProxy: false, muted: false, loadError: { code: 502, description: 'HTTP 502' } } as CellInfo,
      { slotIndex: 0, url: 'https://example.com', canGoBack: false, canGoForward: false, isLoading: false, httpStatus: 200 },
    )
    expect(screen.getByText('error')).toBeTruthy()
    expect(screen.getByText('502')).toBeTruthy()
    expect(screen.queryByText('200')).toBeNull()
  })
})

// A parked cell lists in the table with a "parked" status and its last-known
// info (no inline editing — there's no live browser), plus Activate / Delete.
describe('TableView — parked rows', () => {
  const PARKED: CellInfo = {
    slotIndex: 2,
    state: 'parked',
    status: 'idle',
    label: 'US-West',
    proxy: { host: 'gw.io', port: 8080, raw: 'gw.io:8080', valid: true },
    url: 'https://parked.example/last',
    partition: 'cell-2',
    parkReason: 'manual',
  }

  function renderWithParked(extra: Partial<React.ComponentProps<typeof TableView>> = {}): {
    onActivateParked: ReturnType<typeof vi.fn>
    onDeleteParked: ReturnType<typeof vi.fn>
  } {
    const onActivateParked = vi.fn()
    const onDeleteParked = vi.fn()
    render(
      <TableView
        selectMode={false}
        totalSlots={3}
        cells={[PARKED]}
        navStates={new Map()}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
        onActivateParked={onActivateParked}
        onDeleteParked={onDeleteParked}
        {...extra}
      />,
    )
    return { onActivateParked, onDeleteParked }
  }

  it('lists the parked cell with a "parked" status and its last info', () => {
    renderWithParked()
    expect(screen.getByText('parked')).toBeTruthy()
    expect(screen.getByText('US-West')).toBeTruthy()
    expect(screen.getByText('gw.io:8080')).toBeTruthy()
    // The URL column shows the FULL url (path included), not just the host.
    expect(screen.getByText('https://parked.example/last')).toBeTruthy()
  })

  it('does not offer inline editing on a parked row', () => {
    renderWithParked()
    expect(screen.queryByRole('button', { name: 'Label for cell 3' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Proxy for cell 3' })).toBeNull()
  })

  it('fires Activate / Delete with the parked partition', () => {
    const { onActivateParked, onDeleteParked } = renderWithParked()
    fireEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(onActivateParked).toHaveBeenCalledWith(2, 'cell-2')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onDeleteParked).toHaveBeenCalledWith('cell-2')
  })
})

// With no cells at all, the table still renders its chrome — the header + the
// "+ Add cell" ghost row — just with no data rows (no full-area placeholder).
describe('TableView — empty table', () => {
  it('still shows the table header + the "+ Add cell" row', () => {
    const onAddCell = vi.fn()
    render(
      <TableView
        selectMode={false}
        totalSlots={0}
        cells={[]}
        navStates={new Map()}
        proxyVerified={new Map<number, CellProxyVerifiedPayload>()}
        cellStats={new Map()}
        filterText=""
        filter={EMPTY_FILTER}
        onClearFilter={() => {}}
        hoveredSlot={null}
        onHoverSlot={() => {}}
        soloedSlot={null}
        onSelectCell={() => {}}
        onAddCell={onAddCell}
      />,
    )
    // The table chrome is present (the table + its column headers render)…
    expect(screen.getByTestId('table-view').querySelector('thead')).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'Status' })).toBeTruthy()
    // …and the ghost row (an empty-state message on a truly empty table)
    // creates the first cell on click.
    fireEvent.click(screen.getByText(/No cells yet/))
    expect(onAddCell).toHaveBeenCalled()
  })
})

// Select mode adds a separate sticky Select column (checkboxes) — the # column
// stays put and still shows the row number.
describe('TableView — select mode', () => {
  it('shows no checkboxes when not selecting', () => {
    renderTable(false)
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('adds select-all + per-row checkboxes in a separate column', () => {
    renderTable(true)
    expect(screen.getByRole('checkbox', { name: 'Select all' })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Select cell 1' })).toBeTruthy()
  })

  it('keeps the # row number visible alongside the checkboxes', () => {
    renderTable(true)
    // The # column is not swapped out for the checkbox — both are present.
    expect(screen.getByText('1')).toBeTruthy()
  })
})
