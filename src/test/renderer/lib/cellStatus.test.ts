import { describe, it, expect } from 'vitest'
import { STATUS_COLOR, STATUS_BG } from '../../../renderer/src/lib/cellStatus'

describe('STATUS_COLOR', () => {
  it('has distinct colors for all five states', () => {
    const colors = Object.values(STATUS_COLOR)
    expect(new Set(colors).size).toBe(5)
  })

  it('empty state is transparent', () => {
    expect(STATUS_COLOR.empty).toBe('transparent')
  })

  it('error state is a red color', () => {
    expect(STATUS_COLOR.error).toMatch(/^#[0-9a-f]{6}$/i)
    expect(STATUS_COLOR.error.toLowerCase()).toContain('dc') // #dc2626
  })
})

describe('STATUS_BG', () => {
  it('tints only the error state', () => {
    expect(STATUS_BG.error).toBeTruthy()
    expect(STATUS_BG.live).toBeUndefined()
  })
})
