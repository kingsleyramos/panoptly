import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { TableView } from '../../../renderer/src/table/TableView'
import { EMPTY_FILTER } from '../../../renderer/src/table/filter'
import { mockPanoptly } from '../../setup'
import type {
  CellInfo,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
} from '../../../shared/types'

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

  it('cancels on Escape without firing IPC', () => {
    renderTable()
    fireEvent.click(screen.getByRole('button', { name: 'Label for cell 1' }))
    const input = screen.getByRole('textbox', { name: 'Label for cell 1' })
    fireEvent.change(input, { target: { value: 'discarded' } })
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(mockPanoptly.cell.setLabel).not.toHaveBeenCalledWith(0, 'discarded')
  })
})

// The leading column shows the row number, swapping to a checkbox only in
// Select mode (no always-on checkbox column).
describe('TableView — select mode', () => {
  it('shows no checkboxes when not selecting', () => {
    renderTable(false)
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('replaces the number with checkboxes (select-all + per-row) in select mode', () => {
    renderTable(true)
    expect(screen.getByRole('checkbox', { name: 'Select all' })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Select cell 1' })).toBeTruthy()
  })
})
