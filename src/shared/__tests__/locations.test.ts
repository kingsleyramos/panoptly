import { describe, it, expect } from 'vitest'
import {
  LOCATIONS,
  findLocation,
  buildLanguageInjection,
  locationCountry,
  locationForCountry,
  resolveIdentity,
  identityFromLegacyLocationId,
  sanitizeIdentityConfig,
  applyPresetToIdentity,
  applyCityToIdentity,
  isValidTimezone,
} from '../locations'

describe('LOCATIONS', () => {
  it('has unique ids and valid coordinates / locales', () => {
    const ids = new Set(LOCATIONS.map((l) => l.id))
    expect(ids.size).toBe(LOCATIONS.length)
    for (const l of LOCATIONS) {
      expect(l.lat).toBeGreaterThanOrEqual(-90)
      expect(l.lat).toBeLessThanOrEqual(90)
      expect(l.lng).toBeGreaterThanOrEqual(-180)
      expect(l.lng).toBeLessThanOrEqual(180)
      expect(l.locale).toMatch(/^[a-z]{2}-[A-Z]{2}$/)
      expect(l.label.length).toBeGreaterThan(0)
      // H-4: each location carries an IANA timezone (Region/City) so the cell's
      // clock can be made consistent with the spoofed location.
      expect(l.timezone).toMatch(/^[A-Za-z]+\/[A-Za-z_]+/)
    }
  })
})

describe('findLocation', () => {
  it('resolves a known id', () => {
    expect(findLocation('jp-tyo')?.label).toBe('Tokyo, Japan')
  })
  it('returns null for unknown / empty', () => {
    expect(findLocation('nope')).toBeNull()
    expect(findLocation(null)).toBeNull()
    expect(findLocation(undefined)).toBeNull()
  })
})

// M-13: auto-derive a cell's location from its proxy's exit country.
describe('locationForCountry', () => {
  it('maps a country code to a matching built-in location', () => {
    expect(locationForCountry('JP')?.id).toBe('jp-tyo')
    expect(locationForCountry('jp')?.id).toBe('jp-tyo') // case-insensitive
    expect(locationForCountry('GB')?.id).toBe('uk-lon')
    expect(locationForCountry('BR')?.id).toBe('br-sao')
  })
  it('returns null for an unknown / malformed country', () => {
    expect(locationForCountry('ZZ')).toBeNull() // no built-in city
    expect(locationForCountry('')).toBeNull()
    expect(locationForCountry(null)).toBeNull()
    expect(locationForCountry('USA')).toBeNull() // not a 2-letter code
  })
  it('locationCountry derives the ISO code from the locale', () => {
    expect(locationCountry(findLocation('jp-tyo')!)).toBe('JP')
    expect(locationCountry(findLocation('fr-par')!)).toBe('FR')
  })
})

describe('resolveIdentity', () => {
  const tokyo = findLocation('jp-tyo')!
  it('defaults to block when nothing is set and no auto location', () => {
    const r = resolveIdentity({}, null)
    expect(r.geoPosture).toBe('block')
    expect(r.lat).toBeNull()
    expect(r.locale).toBeNull()
    expect(r.timezone).toBeNull()
  })
  it('AUTO (empty config + auto location) spoofs to the proxy city', () => {
    const r = resolveIdentity({}, tokyo)
    expect(r.geoPosture).toBe('spoof')
    expect(r.lat).toBeCloseTo(tokyo.lat, 3)
    expect(r.locale).toBe(tokyo.locale)
    expect(r.timezone).toBe(tokyo.timezone)
  })
  it('preset geoSource resolves coords + bundles locale/timezone', () => {
    const r = resolveIdentity({ geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: 'jp-tyo' } }, null)
    expect(r.lat).toBeCloseTo(tokyo.lat, 3)
    expect(r.locale).toBe('ja-JP')
    expect(r.timezone).toBe('Asia/Tokyo')
  })
  it('custom coords with a decoupled locale keep coords but override language', () => {
    const r = resolveIdentity(
      { geoPosture: 'spoof', geoSource: { kind: 'custom', lat: 35.6762, lng: 139.6503 }, locale: 'fr-FR' },
      null,
    )
    expect(r.lat).toBeCloseTo(35.6762, 3)
    expect(r.locale).toBe('fr-FR')
  })
  it('unavailable keeps posture but no coords', () => {
    const r = resolveIdentity({ geoPosture: 'unavailable' }, tokyo)
    expect(r.geoPosture).toBe('unavailable')
    expect(r.lat).toBeNull()
  })
  it('unknown preset falls back to block (never leaks real geo)', () => {
    const r = resolveIdentity({ geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: 'nope' } }, null)
    expect(r.geoPosture).toBe('block')
    expect(r.lat).toBeNull()
  })
  it("'auto' locale/timezone pull from the auto location", () => {
    const r = resolveIdentity({ geoPosture: 'block', locale: 'auto', timezone: 'auto' }, tokyo)
    expect(r.geoPosture).toBe('block')
    expect(r.locale).toBe(tokyo.locale)
    expect(r.timezone).toBe(tokyo.timezone)
  })
  it('explicit timezone overrides the preset bundle', () => {
    const r = resolveIdentity(
      { geoPosture: 'spoof', geoSource: { kind: 'preset', presetId: 'jp-tyo' }, timezone: 'Europe/Paris' },
      null,
    )
    expect(r.timezone).toBe('Europe/Paris')
    expect(r.locale).toBe('ja-JP') // still bundled
  })
})

describe('identityFromLegacyLocationId', () => {
  it('maps null / unknown to an empty config', () => {
    expect(identityFromLegacyLocationId(null)).toEqual({})
    expect(identityFromLegacyLocationId('nope')).toEqual({})
  })
  it('maps a known id to a spoof of that preset', () => {
    const cfg = identityFromLegacyLocationId('jp-tyo')
    expect(cfg.geoPosture).toBe('spoof')
    expect(cfg.geoSource).toEqual({ kind: 'preset', presetId: 'jp-tyo' })
    // locale/timezone left to derive from the preset
    expect(resolveIdentity(cfg, null).locale).toBe('ja-JP')
  })
})

describe('sanitizeIdentityConfig', () => {
  it('drops invalid axes and coerces locks', () => {
    const clean = sanitizeIdentityConfig({
      geoPosture: 'spoof',
      geoSource: { kind: 'custom', lat: 999, lng: -999, accuracy: -5, label: 'x'.repeat(200) },
      locale: 'fr-FR',
      timezone: 'Not/AZone!!',
      locks: { geo: true, locale: 'yes', bogus: 1 },
    })
    expect(clean.geoPosture).toBe('spoof')
    // lat/lng clamped to valid range
    expect((clean.geoSource as { lat: number }).lat).toBe(90)
    expect((clean.geoSource as { lng: number }).lng).toBe(-180)
    expect((clean.geoSource as { accuracy: number }).accuracy).toBe(0)
    expect((clean.geoSource as { label: string }).label.length).toBe(120)
    expect(clean.locale).toBe('fr-FR')
    expect(clean.timezone).toBeUndefined() // invalid tz dropped
    expect(clean.locks).toEqual({ geo: true }) // non-true values dropped
  })
  it('rejects an unknown preset id and non-BCP47 locale', () => {
    const clean = sanitizeIdentityConfig({
      geoSource: { kind: 'preset', presetId: 'nope' },
      locale: '"; evil()',
    })
    expect(clean.geoSource).toBeUndefined()
    expect(clean.locale).toBeUndefined()
  })
  it('accepts valid IANA timezone + auto sentinels', () => {
    const clean = sanitizeIdentityConfig({ locale: 'auto', timezone: 'Asia/Tokyo' })
    expect(clean.locale).toBe('auto')
    expect(clean.timezone).toBe('Asia/Tokyo')
  })
})

describe('applyPresetToIdentity (lock-aware)', () => {
  it('fills all axes when nothing locked', () => {
    const next = applyPresetToIdentity({}, 'jp-tyo')
    expect(next.geoPosture).toBe('spoof')
    expect(next.geoSource).toEqual({ kind: 'preset', presetId: 'jp-tyo' })
    expect(next.locale).toBe('ja-JP')
    expect(next.timezone).toBe('Asia/Tokyo')
  })
  it('preserves a locked locale when switching cities', () => {
    const base: import('../types/emulation').IdentityConfig = { locale: 'fr-FR', locks: { locale: true } }
    const next = applyPresetToIdentity(base, 'jp-tyo')
    expect(next.locale).toBe('fr-FR') // kept
    expect(next.geoSource).toEqual({ kind: 'preset', presetId: 'jp-tyo' }) // geo updated
  })
  it('leaves geo untouched when geo is locked', () => {
    const base: import('../types/emulation').IdentityConfig = {
      geoPosture: 'block',
      locks: { geo: true },
    }
    const next = applyPresetToIdentity(base, 'jp-tyo')
    expect(next.geoPosture).toBe('block')
    expect(next.geoSource).toBeUndefined()
    expect(next.locale).toBe('ja-JP') // locale still updated
  })
})

describe('applyCityToIdentity', () => {
  it('sets custom coords + derived locale/timezone', () => {
    const next = applyCityToIdentity({}, { lat: 1.35, lng: 103.8, timezone: 'Asia/Singapore', label: 'Singapore' }, 'en-SG')
    expect(next.geoSource).toEqual({ kind: 'custom', lat: 1.35, lng: 103.8, label: 'Singapore' })
    expect(next.locale).toBe('en-SG')
    expect(next.timezone).toBe('Asia/Singapore')
  })
})

describe('isValidTimezone', () => {
  it('accepts real zones and rejects junk', () => {
    expect(isValidTimezone('Asia/Tokyo')).toBe(true)
    expect(isValidTimezone('UTC')).toBe(true)
    expect(isValidTimezone('Nonsense!!')).toBe(false)
    expect(isValidTimezone('')).toBe(false)
  })
})

describe('buildLanguageInjection', () => {
  it('overrides navigator.language / languages with the locale + primary (M-4)', () => {
    const src = buildLanguageInjection('ja-JP')
    expect(src).toContain('"ja-JP"')
    expect(src).toContain('"ja"')
    expect(src).toContain("'language'")
    expect(src).toContain("'languages'")
  })
  it('rejects a non-BCP-47 value to a safe default (no injection surface)', () => {
    const src = buildLanguageInjection('"; evil() //')
    expect(src).not.toContain('evil')
    expect(src).toContain('"en-US"')
  })
})
