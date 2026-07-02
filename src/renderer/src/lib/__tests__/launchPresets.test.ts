import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { presetCellCount, useLaunchPresets } from '../launchPresets'
import type { LaunchPreset } from '../../../../shared/types'

// presetCellCount drives the rail's per-preset "cells this launches" count, so
// its trailing-blank + max-across-columns rules are the contract worth pinning.
describe('presetCellCount', () => {
  it('is 0 for three empty columns', () => {
    expect(presetCellCount({ labels: '', urls: '', proxies: '' })).toBe(0)
  })
  it('takes the longest column', () => {
    expect(presetCellCount({ labels: 'a\nb', urls: 'x\ny\nz', proxies: 'p' })).toBe(3)
  })
  it('ignores trailing blank lines (a trailing newline is not a cell)', () => {
    expect(presetCellCount({ labels: 'a\nb\n\n', urls: '', proxies: '' })).toBe(2)
  })
  it('counts internal blank lines (they pair with a real row slot)', () => {
    expect(presetCellCount({ labels: 'a\n\nb', urls: '', proxies: '' })).toBe(3)
  })
})

const P = (over: Partial<LaunchPreset> = {}): LaunchPreset =>
  ({ id: 'p1', name: 'Set A', labels: 'a', urls: 'https://a', proxies: 'h:1', ...over })

describe('useLaunchPresets', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.panoptly.preset.list = vi.fn().mockResolvedValue([P()])
    window.panoptly.preset.save = vi.fn().mockResolvedValue([P(), P({ id: 'p2', name: 'Set B' })])
    window.panoptly.preset.delete = vi.fn().mockResolvedValue([])
  })

  it('loads the list on mount and subscribes to pushes', async () => {
    const { result } = renderHook(() => useLaunchPresets())
    await waitFor(() => expect(result.current.presets).toHaveLength(1))
    expect(window.panoptly.preset.list).toHaveBeenCalled()
    expect(window.panoptly.on.presetsUpdate).toHaveBeenCalled()
  })

  it('save forwards the three columns as separate args and ignores a blank name', () => {
    const { result } = renderHook(() => useLaunchPresets())
    act(() => result.current.save('Set B', { labels: 'l', urls: 'u', proxies: 'x' }))
    expect(window.panoptly.preset.save).toHaveBeenCalledWith('Set B', 'l', 'u', 'x')
    act(() => result.current.save('   ', { labels: 'l', urls: 'u', proxies: 'x' }))
    expect(window.panoptly.preset.save).toHaveBeenCalledTimes(1) // blank name did not call through
  })

  it('remove forwards the id', () => {
    const { result } = renderHook(() => useLaunchPresets())
    act(() => result.current.remove('p1'))
    expect(window.panoptly.preset.delete).toHaveBeenCalledWith('p1')
  })

  it('unsubscribes the push listener on unmount', () => {
    const off = vi.fn()
    window.panoptly.on.presetsUpdate = vi.fn().mockReturnValue(off)
    const { unmount } = renderHook(() => useLaunchPresets())
    unmount()
    expect(off).toHaveBeenCalled()
  })
})
