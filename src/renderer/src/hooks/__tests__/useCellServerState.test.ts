import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCellServerState } from '../useCellServerState'
import { mockPanoptly } from '../../../../test-setup'
import type { GridStatePayload, CellNavStatePayload } from '../../../../shared/types'

const INITIAL: GridStatePayload = { rows: 2, cols: 3, gap: 4, cells: [] }

// Capture the callbacks the hook subscribes with so the test can drive main's
// IPC events by hand.
function captureHandlers(): {
  gridUpdate: () => (g: GridStatePayload) => void
  navState: () => (d: CellNavStatePayload) => void
} {
  return {
    gridUpdate: () => (mockPanoptly.on.gridStateUpdate as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0],
    navState: () => (mockPanoptly.on.cellNavState as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0],
  }
}

const liveCell = (slotIndex: number): GridStatePayload['cells'][number] =>
  ({ slotIndex, state: 'live', status: 'live', muted: false, persistent: true }) as GridStatePayload['cells'][number]
const placeholderCell = (slotIndex: number): GridStatePayload['cells'][number] =>
  ({ slotIndex, state: 'placeholder', status: 'idle', muted: false, persistent: true }) as GridStatePayload['cells'][number]

describe('useCellServerState — nav-state pruning', () => {
  beforeEach(() => {
    ;(mockPanoptly.getGridState as ReturnType<typeof vi.fn>).mockResolvedValue(INITIAL)
  })

  it('drops a slot’s stale nav state once it no longer holds a live cell', async () => {
    const h = captureHandlers()
    const { result } = renderHook(() => useCellServerState(INITIAL))

    // Slot 0 launches live and reports a URL.
    act(() => h.gridUpdate()({ ...INITIAL, cells: [liveCell(0)] }))
    act(() => h.navState()({ slotIndex: 0, url: 'https://kingsleyramos.dev', canGoBack: false, canGoForward: false, isLoading: false }))
    expect(result.current.navStates.get(0)?.url).toBe('https://kingsleyramos.dev')

    // Slot 0 is closed (grid now empty). Its nav state must be pruned so a new
    // cell reusing the slot doesn't inherit the old URL.
    act(() => h.gridUpdate()({ ...INITIAL, cells: [] }))
    expect(result.current.navStates.has(0)).toBe(false)

    // A fresh placeholder reuses slot 0 — it must show NO url (empty nav).
    act(() => h.gridUpdate()({ ...INITIAL, cells: [placeholderCell(0)] }))
    expect(result.current.navStates.has(0)).toBe(false)
  })

  it('keeps nav state for slots that are still live', () => {
    const h = captureHandlers()
    const { result } = renderHook(() => useCellServerState(INITIAL))
    act(() => h.gridUpdate()({ ...INITIAL, cells: [liveCell(0), liveCell(1)] }))
    act(() => h.navState()({ slotIndex: 0, url: 'https://a.test', canGoBack: false, canGoForward: false, isLoading: false }))
    act(() => h.navState()({ slotIndex: 1, url: 'https://b.test', canGoBack: false, canGoForward: false, isLoading: false }))
    // Close only slot 1.
    act(() => h.gridUpdate()({ ...INITIAL, cells: [liveCell(0)] }))
    expect(result.current.navStates.get(0)?.url).toBe('https://a.test')
    expect(result.current.navStates.has(1)).toBe(false)
  })
})
