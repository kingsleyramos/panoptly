import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { useWorkspaces } from '../../../renderer/src/lib/workspaces'
import { useProxyPools } from '../../../renderer/src/lib/proxyPools'
import { mockPanoptly } from '../../setup'
import type { SessionFile } from '../../../shared/types'

const data: SessionFile = {
  version: 1,
  layout: { columnWeights: [1], rowWeights: [1], gap: 4 },
  mobileEmulation: false,
  cells: [],
}

// A — the named-workspace and proxy-pool lists moved from renderer localStorage
// to a main-owned userData store. The hooks migrate any legacy localStorage
// entries into the main store ONCE, then drop the old key.
describe('useWorkspaces migration (localStorage → main store)', () => {
  beforeEach(() => localStorage.clear())

  it('lifts legacy workspaces into the main store and clears the legacy key', async () => {
    localStorage.setItem(
      'panoptly.workspaces',
      JSON.stringify([{ id: 'w1', name: 'Old WS', savedAt: 1, data }]),
    )
    renderHook(() => useWorkspaces())
    await waitFor(() =>
      expect(mockPanoptly.workspace.save).toHaveBeenCalledWith('Old WS', expect.any(Object)),
    )
    expect(localStorage.getItem('panoptly.workspaces')).toBeNull()
  })

  it('does not migrate when there is no legacy data', async () => {
    renderHook(() => useWorkspaces())
    await waitFor(() => expect(mockPanoptly.workspace.list).toHaveBeenCalled())
    expect(mockPanoptly.workspace.save).not.toHaveBeenCalled()
  })
})

describe('useProxyPools migration (localStorage → main store)', () => {
  beforeEach(() => localStorage.clear())

  it('lifts legacy pools into the main store (which redacts) and clears the key', async () => {
    localStorage.setItem(
      'panoptly.proxyPools',
      JSON.stringify([{ id: 'p1', name: 'Old Pool', proxies: ['1.2.3.4:8080'], updatedAt: 1 }]),
    )
    renderHook(() => useProxyPools())
    await waitFor(() =>
      expect(mockPanoptly.proxyPool.save).toHaveBeenCalledWith('Old Pool', ['1.2.3.4:8080']),
    )
    expect(localStorage.getItem('panoptly.proxyPools')).toBeNull()
  })

  it('does not migrate when there is no legacy data', async () => {
    renderHook(() => useProxyPools())
    await waitFor(() => expect(mockPanoptly.proxyPool.list).toHaveBeenCalled())
    expect(mockPanoptly.proxyPool.save).not.toHaveBeenCalled()
  })
})
