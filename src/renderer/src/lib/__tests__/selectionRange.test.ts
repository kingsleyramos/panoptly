import { describe, it, expect } from 'vitest'
import { rangeInOrder } from '../selectionRange'

describe('rangeInOrder', () => {
  const order = [0, 1, 2, 3, 4, 5]

  it('selects anchor→target inclusive, forward', () => {
    expect(rangeInOrder(order, 1, 4)).toEqual([1, 2, 3, 4])
  })

  it('selects the same range regardless of direction', () => {
    expect(rangeInOrder(order, 4, 1)).toEqual([1, 2, 3, 4])
  })

  it('a single-cell range is just that cell', () => {
    expect(rangeInOrder(order, 3, 3)).toEqual([3])
  })

  it('follows the given order, not the numeric value (sorted/filtered views)', () => {
    // A filtered/sorted table: display order differs from slot ids.
    const visible = [5, 2, 8, 1, 9]
    expect(rangeInOrder(visible, 2, 1)).toEqual([2, 8, 1])
  })

  it('returns empty when an endpoint is not on screen', () => {
    expect(rangeInOrder(order, 1, 99)).toEqual([])
    expect(rangeInOrder(order, 99, 1)).toEqual([])
  })
})
