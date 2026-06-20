import { describe, it, expect } from 'vitest'
import * as cellStatus from '../../../renderer/src/lib/cellStatus'
import { STATUS_TOKEN } from '../../../renderer/src/lib/cellStatus'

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
    for (const key of ['live', 'loading', 'error', 'dead', 'idle', 'empty']) {
      expect(STATUS_TOKEN[key]).toBeTruthy()
    }
  })
})
