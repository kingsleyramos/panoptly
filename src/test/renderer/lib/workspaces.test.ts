import { describe, it, expect, beforeEach } from 'vitest'
import {
  upsertWorkspaceByName,
  deleteWorkspace,
  loadWorkspaces,
  saveWorkspaces,
  type Workspace,
} from '../../../renderer/src/lib/workspaces'
import type { SessionFile } from '../../../shared/types'

const data: SessionFile = {
  version: 1,
  layout: { columnWeights: [1, 1], rowWeights: [1], gap: 4 },
  mobileEmulation: false,
  cells: [],
}

describe('upsertWorkspaceByName', () => {
  it('inserts newest-first', () => {
    const a = upsertWorkspaceByName([], 'A', data, 100)
    const b = upsertWorkspaceByName(a, 'B', data, 200)
    expect(b.map((w) => w.name)).toEqual(['B', 'A'])
  })
  it('overwrites a same-named workspace (case-insensitive), keeping identity', () => {
    const a = upsertWorkspaceByName([], 'Work', data, 100)
    const b = upsertWorkspaceByName(a, 'work', data, 300)
    expect(b).toHaveLength(1)
    expect(b[0].id).toBe(a[0].id)
    expect(b[0].savedAt).toBe(300)
  })
})

describe('deleteWorkspace', () => {
  it('removes by id', () => {
    const base: Workspace[] = [
      { id: '1', name: 'a', savedAt: 1, data },
      { id: '2', name: 'b', savedAt: 2, data },
    ]
    expect(deleteWorkspace(base, '1').map((w) => w.id)).toEqual(['2'])
  })
})

describe('persistence', () => {
  beforeEach(() => localStorage.clear())
  it('round-trips newest-first and drops malformed entries', () => {
    saveWorkspaces([
      { id: '1', name: 'old', savedAt: 100, data },
      { id: '2', name: 'new', savedAt: 500, data },
    ])
    expect(loadWorkspaces().map((w) => w.name)).toEqual(['new', 'old'])

    localStorage.setItem('panoptly.workspaces', JSON.stringify([{ id: 'x', name: 'bad' }]))
    expect(loadWorkspaces()).toEqual([]) // missing data/savedAt → dropped
  })
})
