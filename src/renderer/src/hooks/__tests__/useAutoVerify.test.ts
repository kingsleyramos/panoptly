import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAutoVerify } from '../useAutoVerify'
import { mockPanoptly } from '../../../../test-setup'
import type { CellInfo, CellProxyVerifiedPayload } from '../../../../../shared/types'

// TC-U7: useAutoVerify re-verify cadence.
// RETRY_DEAD_MS = 30_000, RECHECK_OK_MS = 3 * 60_000 = 180_000, POLL_MS = 15_000.
// The live-only filter ensures parked/placeholder cells are never touched.
// The !pv skip prevents piling on while an initial verify is still in-flight.

function makeCell(slotIndex: number, hasProxy: boolean, state: CellInfo['state'] = 'live'): CellInfo {
  return {
    slotIndex,
    state,
    proxy: hasProxy ? { raw: 'host:1080:user:pass' } : undefined,
  } as CellInfo
}

function makePv(overrides: Partial<CellProxyVerifiedPayload> = {}): CellProxyVerifiedPayload {
  return { ip: '1.2.3.4', geo: 'US', dead: false, direct: false, ...overrides } as CellProxyVerifiedPayload
}

describe('useAutoVerify (TC-U7)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('retries a dead proxy after 30 s', () => {
    const cells = [makeCell(0, true)]
    const pv = new Map([[0, makePv({ dead: true })]])

    renderHook(() => useAutoVerify(cells, pv))

    act(() => { vi.advanceTimersByTime(31_000) })

    expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(0)
  })

  it('re-checks a healthy proxy after 3 min', () => {
    const cells = [makeCell(0, true)]
    const pv = new Map([[0, makePv({ dead: false })]])

    renderHook(() => useAutoVerify(cells, pv))

    // 30 s should not trigger the healthy-refresh interval
    act(() => { vi.advanceTimersByTime(30_000) })
    expect(mockPanoptly.cell.verify).not.toHaveBeenCalled()

    // 180 s should trigger it
    act(() => { vi.advanceTimersByTime(150_001) })
    expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(0)
  })

  it('skips a cell whose initial verify is still in-flight (!pv)', () => {
    const cells = [makeCell(0, true)]
    const pv = new Map<number, CellProxyVerifiedPayload>() // no entry → in-flight

    renderHook(() => useAutoVerify(cells, pv))

    act(() => { vi.advanceTimersByTime(31_000) })

    // No verify call — don't pile on while the initial request is outstanding
    expect(mockPanoptly.cell.verify).not.toHaveBeenCalled()
  })

  it('skips non-live cells (parked, placeholder)', () => {
    const cells = [
      makeCell(0, true, 'parked'),
      makeCell(1, true, 'placeholder'),
    ]
    const pv = new Map([[0, makePv({ dead: true })], [1, makePv({ dead: true })]])

    renderHook(() => useAutoVerify(cells, pv))

    act(() => { vi.advanceTimersByTime(31_000) })

    expect(mockPanoptly.cell.verify).not.toHaveBeenCalled()
  })

  it('re-pings a direct cell with no IP after 30 s', () => {
    const cells = [makeCell(0, false)] // no proxy → direct cell
    const pv = new Map([[0, makePv({ dead: false, ip: '' })]])

    renderHook(() => useAutoVerify(cells, pv))

    act(() => { vi.advanceTimersByTime(31_000) })

    expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(0)
  })

  it('re-checks a direct cell that already has an IP after 3 min', () => {
    const cells = [makeCell(0, false)]
    const pv = new Map([[0, makePv({ ip: '1.2.3.4', dead: false })]])

    renderHook(() => useAutoVerify(cells, pv))

    act(() => { vi.advanceTimersByTime(30_000) })
    expect(mockPanoptly.cell.verify).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(150_001) })
    expect(mockPanoptly.cell.verify).toHaveBeenCalledWith(0)
  })
})
