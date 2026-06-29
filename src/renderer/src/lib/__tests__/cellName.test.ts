import { describe, it, expect } from 'vitest'
import { cellName } from '../cellName'

describe('cellName', () => {
  it('returns trimmed label when set, regardless of mode', () => {
    expect(cellName(0, '  My Cell  ', 'number', 'Default')).toBe('My Cell')
    expect(cellName(0, 'Alice', 'dash')).toBe('Alice')
  })

  it('returns en-dash in dash mode when no label', () => {
    expect(cellName(3, undefined, 'dash')).toBe('–')
    expect(cellName(3, '', 'dash')).toBe('–')
    expect(cellName(3, '   ', 'dash')).toBe('–')
  })

  it('returns defaultName in number mode when label is absent', () => {
    expect(cellName(0, undefined, 'number', 'Slot A')).toBe('Slot A')
    expect(cellName(0, '', 'number', '  Trimmed  ')).toBe('Trimmed')
  })

  it('falls back to slot+1 in number mode when label and defaultName are absent', () => {
    expect(cellName(0, undefined, 'number')).toBe('1')
    expect(cellName(4, undefined, 'number')).toBe('5')
    expect(cellName(4, '', 'number', '')).toBe('5')
  })

  it('defaults to number mode when mode is omitted', () => {
    expect(cellName(2)).toBe('3')
    expect(cellName(2, 'Label')).toBe('Label')
  })
})
