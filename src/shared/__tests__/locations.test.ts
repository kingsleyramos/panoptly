import { describe, it, expect } from 'vitest'
import { LOCATIONS, findLocation, buildGeoInjection, buildLanguageInjection, locationCountry, locationForCountry } from '../locations'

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

describe('buildGeoInjection', () => {
  it('embeds the coordinates and overrides the geolocation API', () => {
    const src = buildGeoInjection(35.6762, 139.6503)
    expect(src).toContain('latitude: 35.6762')
    expect(src).toContain('longitude: 139.6503')
    expect(src).toContain('navigator.geolocation.getCurrentPosition')
    expect(src).toContain('navigator.geolocation.watchPosition')
  })
  it('coerces input to finite numbers (no injection surface)', () => {
    // A non-numeric value collapses to NaN in the emitted source, never raw text.
    const src = buildGeoInjection(Number('1; evil()'), 2)
    expect(src).toContain('latitude: NaN')
    expect(src).not.toContain('evil')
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
