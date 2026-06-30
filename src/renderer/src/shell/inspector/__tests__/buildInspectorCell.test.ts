import { describe, it, expect } from 'vitest'
import { buildInspectorCell } from '../buildInspectorCell'
import type { CellInfo, CellNavStatePayload, CellProxyVerifiedPayload, MirrorStatePayload } from '../../../../../shared/types'

function makeCell(overrides: Partial<CellInfo> = {}): CellInfo {
  return {
    slotIndex: 0,
    state: 'live',
    status: 'live',
    hasProxy: false,
    ...overrides,
  } as CellInfo
}

const emptyNavStates = new Map<number, CellNavStatePayload>()
const emptyVerified = new Map<number, CellProxyVerifiedPayload>()
const noMirror: Pick<MirrorStatePayload, 'leaderSlot'> = { leaderSlot: null }

describe('buildInspectorCell — no focused cell', () => {
  it('returns null when fInfo is undefined', () => {
    expect(buildInspectorCell(undefined, 0, 0, emptyNavStates, emptyVerified, null, noMirror)).toBeNull()
  })
})

describe('buildInspectorCell — live cell', () => {
  it('returns an InspectorCell with isLive:true', () => {
    const result = buildInspectorCell(makeCell({ state: 'live', status: 'live' }), 0, 1, emptyNavStates, emptyVerified, null, noMirror)
    expect(result?.isLive).toBe(true)
    expect(result?.isParked).toBeUndefined()
    expect(result?.isPlaceholder).toBeUndefined()
  })

  it('reflects navState from the map', () => {
    const nav: CellNavStatePayload = { slotIndex: 0, url: 'https://example.com', canGoBack: false, canGoForward: false, isLoading: false }
    const navStates = new Map([[0, nav]])
    const result = buildInspectorCell(makeCell(), 0, 1, navStates, emptyVerified, null, noMirror)
    expect(result?.url).toBe('https://example.com')
    expect(result?.navState).toBe(nav)
  })

  it('reflects proxyVerified from the map', () => {
    const pv: CellProxyVerifiedPayload = { slotIndex: 0, ip: '1.2.3.4', geo: 'US', dead: false }
    const verified = new Map([[0, pv]])
    const result = buildInspectorCell(makeCell(), 0, 1, emptyNavStates, verified, null, noMirror)
    expect(result?.proxyVerified).toBe(pv)
  })

  it('sets soloed:true when soloedSlot matches focusedSlot', () => {
    const result = buildInspectorCell(makeCell(), 3, 1, emptyNavStates, emptyVerified, 3, noMirror)
    expect(result?.soloed).toBe(true)
  })

  it('sets soloed:false when soloedSlot differs', () => {
    const result = buildInspectorCell(makeCell(), 3, 1, emptyNavStates, emptyVerified, 5, noMirror)
    expect(result?.soloed).toBe(false)
  })

  it('sets isLeader:true when mirror.leaderSlot matches focusedSlot', () => {
    const result = buildInspectorCell(makeCell(), 2, 1, emptyNavStates, emptyVerified, null, { leaderSlot: 2 })
    expect(result?.isLeader).toBe(true)
  })

  it('carries fPos as pos', () => {
    const result = buildInspectorCell(makeCell(), 0, 7, emptyNavStates, emptyVerified, null, noMirror)
    expect(result?.pos).toBe(7)
  })

  it('defaults muted to false when fInfo.muted is undefined', () => {
    const result = buildInspectorCell(makeCell({ muted: undefined }), 0, 1, emptyNavStates, emptyVerified, null, noMirror)
    expect(result?.muted).toBe(false)
  })
})

describe('buildInspectorCell — placeholder cell', () => {
  it('returns isPlaceholder:true, isLive:false', () => {
    const result = buildInspectorCell(makeCell({ state: 'placeholder' }), 0, 1, emptyNavStates, emptyVerified, null, noMirror)
    expect(result?.isLive).toBe(false)
    expect(result?.isPlaceholder).toBe(true)
    expect(result?.status).toBe('idle')
    expect(result?.soloed).toBe(false)
    expect(result?.isLeader).toBe(false)
  })

  it('carries the configured url', () => {
    const result = buildInspectorCell(makeCell({ state: 'placeholder', url: 'https://placeholder.com' }), 0, 1, emptyNavStates, emptyVerified, null, noMirror)
    expect(result?.url).toBe('https://placeholder.com')
  })
})

describe('buildInspectorCell — parked cell', () => {
  it('returns isParked:true, isLive:false', () => {
    const result = buildInspectorCell(
      makeCell({ state: 'parked', parkReason: 'manual', partition: 'persist:cell-0' }),
      0, 1, emptyNavStates, emptyVerified, null, noMirror,
    )
    expect(result?.isLive).toBe(false)
    expect(result?.isParked).toBe(true)
    expect(result?.parkReason).toBe('manual')
    expect(result?.partition).toBe('persist:cell-0')
    expect(result?.status).toBe('idle')
  })
})

describe('buildInspectorCell — empty/unknown state', () => {
  it('returns null for state=empty', () => {
    const result = buildInspectorCell(makeCell({ state: 'empty' }), 0, 1, emptyNavStates, emptyVerified, null, noMirror)
    expect(result).toBeNull()
  })
})
