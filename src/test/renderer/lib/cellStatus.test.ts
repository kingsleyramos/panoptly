import { describe, it, expect } from 'vitest'
import * as cellStatus from '../../../renderer/src/lib/cellStatus'
import { STATUS_VAR, countProxyDead, countCrashed } from '../../../renderer/src/lib/cellStatus'

describe('cellStatus palette', () => {
  // Backlog #33 — STATUS_COLOR / STATUS_BG were a dead parallel palette. Stage 8
  // also removed the Fluent-token STATUS_TOKEN + the Fluent-icon STATUS_ICON
  // (only the deleted config table used them); STATUS_VAR (design tokens) is now
  // the single source of truth for the cell dot.
  it('no longer exports the dead/Fluent palettes', () => {
    expect('STATUS_COLOR' in cellStatus).toBe(false)
    expect('STATUS_BG' in cellStatus).toBe(false)
    expect('STATUS_TOKEN' in cellStatus).toBe(false)
    expect('STATUS_ICON' in cellStatus).toBe(false)
  })

  it('STATUS_VAR covers every browser status used by the cell dot', () => {
    for (const key of ['live', 'loading', 'error', 'dead', 'crashed', 'idle', 'empty']) {
      expect(STATUS_VAR[key]).toBeTruthy()
    }
  })
})

describe('countProxyDead (#14 — proxy-health is a separate headline count)', () => {
  it('counts only the live cells whose proxy verification is dead', () => {
    const live = [{ slotIndex: 0 }, { slotIndex: 1 }, { slotIndex: 2 }]
    const pv = new Map([
      [0, { dead: true }],
      [1, { dead: false }],
      [2, { dead: true }],
    ])
    expect(countProxyDead(live, pv)).toBe(2)
  })

  it('is 0 when nothing is dead or unverified', () => {
    expect(countProxyDead([{ slotIndex: 0 }], new Map([[0, { dead: false }]]))).toBe(0)
    expect(countProxyDead([{ slotIndex: 0 }], new Map())).toBe(0)
  })
})

describe('countCrashed (M4 — crashed cells are their own headline count)', () => {
  it('counts only the live cells whose renderer crashed', () => {
    const live = [
      { status: 'live' as const },
      { status: 'crashed' as const },
      { status: 'loading' as const },
      { status: 'crashed' as const },
    ]
    expect(countCrashed(live)).toBe(2)
  })

  it('is 0 when nothing crashed', () => {
    expect(countCrashed([{ status: 'live' as const }, { status: 'dead' as const }])).toBe(0)
    expect(countCrashed([])).toBe(0)
  })
})
