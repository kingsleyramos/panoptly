import { describe, it, expect, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useGridSelection } from '../useGridSelection'
import type { GridStatePayload } from '../../../../../shared/types'

// TC-U6: applySelectPick quick-pick → slot-set mapping.
// Destructive bulk ops (bulkClose/bulkPark) run over the selection; a stale or
// mis-classified selection could close/park the wrong cells.

type Cell = GridStatePayload['cells'][number]

function makeCell(slotIndex: number, overrides: Partial<Cell> = {}): Cell {
  return {
    slotIndex,
    state: 'live',
    status: 'live',
    muted: false,
    ...overrides,
  } as Cell
}

const CELLS: Cell[] = [
  makeCell(0, { status: 'live' }),
  makeCell(1, { status: 'dead' }),
  makeCell(2, { status: 'error' }),
  makeCell(3, { status: 'crashed' }),
  makeCell(4, { status: 'live', muted: true }),
  makeCell(5, { state: 'parked', status: undefined }),
  makeCell(6, { state: 'placeholder', status: undefined }),
]

describe('useGridSelection.applySelectPick (TC-U6)', () => {
  const onFocus = vi.fn()

  function hook() {
    return renderHook(() => useGridSelection(CELLS, onFocus))
  }

  it("'all' selects every non-empty cell", () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('all'))
    // 'parked' and 'placeholder' have state !== 'empty', so they're included
    expect(result.current.selectedSlots).toEqual(new Set([0, 1, 2, 3, 4, 5, 6]))
  })

  it("'live' selects only cells with status === 'live'", () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('live'))
    expect(result.current.selectedSlots).toEqual(new Set([0, 4]))
  })

  it("'dead' selects cells with status 'dead' or 'error'", () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('dead'))
    expect(result.current.selectedSlots).toEqual(new Set([1, 2]))
  })

  it("'crashed' selects only crashed cells", () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('crashed'))
    expect(result.current.selectedSlots).toEqual(new Set([3]))
  })

  it("'muted' selects only muted cells", () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('muted'))
    expect(result.current.selectedSlots).toEqual(new Set([4]))
  })

  it('stores the applied pick key', () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('live'))
    expect(result.current.selectPick).toBe('live')
  })

  it('clears the pick key on a manual toggle', () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('live'))
    act(() => result.current.toggleSelectSlot(0))
    expect(result.current.selectPick).toBeNull()
  })

  it('exitSelectMode clears selection and pick key', () => {
    const { result } = hook()
    act(() => result.current.applySelectPick('all'))
    act(() => result.current.exitSelectMode())
    expect(result.current.selectedSlots.size).toBe(0)
    expect(result.current.selectPick).toBeNull()
    expect(result.current.selectMode).toBe(false)
  })
})
