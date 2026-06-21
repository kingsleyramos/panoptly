import { describe, it, expect } from 'vitest'
import { tokens } from '@fluentui/react-components'
import * as cellStatus from '../../../renderer/src/lib/cellStatus'
import { STATUS_TOKEN, STATUS_ICON, countProxyDead, countCrashed } from '../../../renderer/src/lib/cellStatus'

describe('cellStatus palette', () => {
  // Backlog #33 — STATUS_COLOR / STATUS_BG were a dead parallel palette (only
  // this test referenced them; STATUS_TOKEN drives the real dot + table). They
  // had also drifted from the Fluent tokens, so reusing them would silently
  // fail in one theme. They must be removed; STATUS_TOKEN is the single source
  // of truth, and STATUS_BG held a Tailwind class string in a Tailwind-free app.
  it('no longer exports the dead STATUS_COLOR / STATUS_BG parallel palette', () => {
    expect('STATUS_COLOR' in cellStatus).toBe(false)
    expect('STATUS_BG' in cellStatus).toBe(false)
  })

  it('STATUS_TOKEN covers every browser status used by the dot and table', () => {
    for (const key of ['live', 'loading', 'error', 'dead', 'crashed', 'idle', 'empty']) {
      expect(STATUS_TOKEN[key]).toBeTruthy()
    }
  })

  // #42 — brand is reserved for the mirror-leader signal; the idle dot must not
  // sit on the brand token (and stays distinct from the empty neutral).
  it('keeps the idle dot off the brand token', () => {
    expect(STATUS_TOKEN.idle).not.toBe(tokens.colorBrandForeground1)
    expect(STATUS_TOKEN.idle).not.toBe(STATUS_TOKEN.empty)
  })
})

describe('STATUS_ICON (#16 — distinct shape per status, not color-only)', () => {
  it('uses a distinct glyph for live / error / idle', () => {
    expect(STATUS_ICON.live).not.toBe(STATUS_ICON.error)
    expect(STATUS_ICON.live).not.toBe(STATUS_ICON.idle)
    expect(STATUS_ICON.error).not.toBe(STATUS_ICON.idle)
  })

  it('aliases dead + crashed to the error glyph', () => {
    expect(STATUS_ICON.dead).toBe(STATUS_ICON.error)
    expect(STATUS_ICON.crashed).toBe(STATUS_ICON.error)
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
