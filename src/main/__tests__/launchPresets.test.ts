import { describe, it, expect, beforeEach, vi } from 'vitest'

// launchPresets imports `app` from electron (only for the fs migration); stub it
// so the pure list operations below can be imported + tested without Electron.
vi.mock('electron', () => ({ app: { getPath: () => '/nonexistent-userdata' } }))

import { listPresets, savePreset, deletePreset, setPresets } from '../launchPresets'

const cols = (proxies = '') => ({ labels: 'a\nb', urls: 'x.com', proxies })

describe('launchPresets store', () => {
  beforeEach(() => setPresets([]))

  it('adds a named preset with the three columns', () => {
    const list = savePreset('US Res', cols('p1\np2'))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ name: 'US Res', labels: 'a\nb', urls: 'x.com', proxies: 'p1\np2' })
    expect(list[0].id).toBeTruthy()
  })

  it('overwrites an existing preset of the same name (case-insensitive), not a duplicate', () => {
    savePreset('Pool', cols('old'))
    const list = savePreset('  pool  ', cols('new'))
    expect(list).toHaveLength(1)
    expect(list[0].proxies).toBe('new')
    expect(list[0].name).toBe('pool') // trimmed
  })

  it('ignores a blank name', () => {
    expect(savePreset('   ', cols())).toHaveLength(0)
  })

  it('deletes by id', () => {
    const [a] = savePreset('A', cols())
    savePreset('B', cols())
    const list = deletePreset(a.id)
    expect(list.map((p) => p.name)).toEqual(['B'])
  })

  it('setPresets replaces the list; undefined clears it', () => {
    savePreset('A', cols())
    setPresets([{ id: 'x', name: 'Loaded', labels: '', urls: '', proxies: '' }])
    expect(listPresets().map((p) => p.name)).toEqual(['Loaded'])
    setPresets(undefined)
    expect(listPresets()).toEqual([])
  })
})
