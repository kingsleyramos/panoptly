import { describe, it, expect } from 'vitest'
import { isValidSessionFile, normalizeParkReason } from '../sessionFile'

function validFile(overrides: Record<string, unknown> = {}): unknown {
  return {
    version: 2,
    layout: {
      columnWeights: [1, 1],
      rowWeights: [1, 1],
      gap: 4,
    },
    mobileEmulation: false,
    cells: [],
    ...overrides,
  }
}

describe('isValidSessionFile', () => {
  it('accepts a valid v2 file', () => {
    expect(isValidSessionFile(validFile())).toBe(true)
  })

  it('accepts a valid v1 file', () => {
    expect(isValidSessionFile(validFile({ version: 1 }))).toBe(true)
  })

  it('rejects null', () => {
    expect(isValidSessionFile(null)).toBe(false)
  })

  it('rejects a non-object', () => {
    expect(isValidSessionFile('string')).toBe(false)
    expect(isValidSessionFile(42)).toBe(false)
  })

  it('rejects an unknown version', () => {
    expect(isValidSessionFile(validFile({ version: 3 }))).toBe(false)
    expect(isValidSessionFile(validFile({ version: 0 }))).toBe(false)
  })

  it('rejects a missing layout', () => {
    expect(isValidSessionFile(validFile({ layout: null }))).toBe(false)
    expect(isValidSessionFile(validFile({ layout: undefined }))).toBe(false)
  })

  it('rejects empty column weights', () => {
    expect(isValidSessionFile(validFile({ layout: { columnWeights: [], rowWeights: [1], gap: 4 } }))).toBe(false)
  })

  it('rejects zero/negative weights', () => {
    expect(isValidSessionFile(validFile({ layout: { columnWeights: [0, 1], rowWeights: [1], gap: 4 } }))).toBe(false)
    expect(isValidSessionFile(validFile({ layout: { columnWeights: [-1, 1], rowWeights: [1], gap: 4 } }))).toBe(false)
  })

  it('rejects non-finite weights', () => {
    expect(isValidSessionFile(validFile({ layout: { columnWeights: [Infinity], rowWeights: [1], gap: 4 } }))).toBe(false)
    expect(isValidSessionFile(validFile({ layout: { columnWeights: [NaN], rowWeights: [1], gap: 4 } }))).toBe(false)
  })

  it('rejects a file with more than 30 columns', () => {
    expect(isValidSessionFile(validFile({
      layout: { columnWeights: Array(31).fill(1), rowWeights: [1], gap: 4 },
    }))).toBe(false)
  })

  it('rejects a file with more than 20 rows', () => {
    expect(isValidSessionFile(validFile({
      layout: { columnWeights: [1], rowWeights: Array(21).fill(1), gap: 4 },
    }))).toBe(false)
  })

  it('accepts a 30×20 grid (maximum)', () => {
    expect(isValidSessionFile(validFile({
      layout: { columnWeights: Array(30).fill(1), rowWeights: Array(20).fill(1), gap: 4 },
    }))).toBe(true)
  })

  it('rejects a file with no cells array', () => {
    expect(isValidSessionFile(validFile({ cells: 'not-an-array' }))).toBe(false)
    expect(isValidSessionFile(validFile({ cells: undefined }))).toBe(false)
  })
})

describe('normalizeParkReason', () => {
  it('passes through governor-cap', () => {
    expect(normalizeParkReason('governor-cap')).toBe('governor-cap')
  })

  it('passes through governor-pressure', () => {
    expect(normalizeParkReason('governor-pressure')).toBe('governor-pressure')
  })

  it('falls back to manual for unknown reasons', () => {
    expect(normalizeParkReason('restored')).toBe('manual')
    expect(normalizeParkReason(undefined)).toBe('manual')
    expect(normalizeParkReason(null)).toBe('manual')
    expect(normalizeParkReason('')).toBe('manual')
    expect(normalizeParkReason(42)).toBe('manual')
  })
})
