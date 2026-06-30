import { describe, it, expect } from 'vitest'
import { buildClientHintsInjection, alignClientHintHeaders } from '../uaHints'

describe('buildClientHintsInjection (M-3)', () => {
  it('off → no override', () => {
    expect(buildClientHintsInjection('off')).toBe('')
  })
  it('mobile (Safari) → presents NO userAgentData', () => {
    const src = buildClientHintsInjection('mobile')
    expect(src).toContain("'userAgentData'")
    expect(src).toContain('get: () => undefined')
  })
  it('desktop → Chrome-on-Windows userAgentData', () => {
    const src = buildClientHintsInjection('desktop')
    expect(src).toContain('"Windows"')
    expect(src).toContain('mobile: false')
    expect(src).toContain('getHighEntropyValues')
    expect(src).toContain('Google Chrome')
  })
})

describe('alignClientHintHeaders (M-3)', () => {
  const baseHints = (): Record<string, string> => ({
    'sec-ch-ua': '"Chromium";v="120"',
    'sec-ch-ua-mobile': '?1',
    'sec-ch-ua-platform': '"macOS"',
    'sec-ch-ua-platform-version': '"14.0.0"',
    'Accept-Language': 'en-US',
  })

  it('off → leaves the real hints untouched', () => {
    const h = baseHints()
    alignClientHintHeaders(h, 'off')
    expect(h['sec-ch-ua-platform']).toBe('"macOS"')
  })

  it('mobile (Safari) → strips ALL Sec-CH-UA* headers (case-insensitive)', () => {
    const h = { ...baseHints(), 'Sec-CH-UA-Model': '"Pixel"' }
    alignClientHintHeaders(h, 'mobile')
    for (const k of Object.keys(h)) expect(k.toLowerCase().startsWith('sec-ch-ua')).toBe(false)
    expect(h['Accept-Language']).toBe('en-US') // unrelated header preserved
  })

  it('desktop → pins platform/mobile to Windows and drops high-entropy hints', () => {
    const h = baseHints()
    alignClientHintHeaders(h, 'desktop')
    expect(h['sec-ch-ua-platform']).toBe('"Windows"')
    expect(h['sec-ch-ua-mobile']).toBe('?0')
    expect(h['sec-ch-ua-platform-version']).toBeUndefined()
    expect(h['sec-ch-ua']).toBe('"Chromium";v="120"') // low-entropy brand list kept
  })
})
