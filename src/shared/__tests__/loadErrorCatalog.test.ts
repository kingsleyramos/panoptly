import { describe, it, expect } from 'vitest'
import { describeLoadError } from '../loadErrorCatalog'

describe('describeLoadError', () => {
  describe('HTTP status path', () => {
    it('maps well-known 4xx to specific copy', () => {
      const r = describeLoadError(404, 'HTTP 404')
      expect(r.short).toBe('HTTP 404')
      expect(r.headline).toBe('Page not found')
      expect(r.detail).toMatch(/could not find/)
    })

    it('maps well-known 5xx to specific copy', () => {
      const r = describeLoadError(500, 'HTTP 500')
      expect(r.short).toBe('HTTP 500')
      expect(r.headline).toBe('Server error')
    })

    it('accepts numeric code with non-HTTP description string', () => {
      // code in 400–599 triggers HTTP path even when description is not "HTTP N"
      const r = describeLoadError(403, 'Forbidden')
      expect(r.short).toBe('HTTP 403')
    })

    it('falls back to generic 4xx copy for unmapped status', () => {
      const r = describeLoadError(418, 'HTTP 418')
      expect(r.short).toBe('HTTP 418')
      expect(r.headline).toBe('Request failed')
      expect(r.detail).toMatch(/server rejected/)
    })

    it('falls back to generic 5xx copy for unmapped status', () => {
      const r = describeLoadError(599, 'HTTP 599')
      expect(r.short).toBe('HTTP 599')
      expect(r.headline).toBe('Server error')
    })

    it('accepts "HTTP 404" string entry point without a matching numeric code', () => {
      const r = describeLoadError(0, 'HTTP 404')
      expect(r.short).toBe('HTTP 404')
      expect(r.headline).toBe('Page not found')
    })
  })

  describe('net-error path', () => {
    it('maps ERR_NAME_NOT_RESOLVED to DNS copy', () => {
      const r = describeLoadError(-105, 'ERR_NAME_NOT_RESOLVED', 'https://example.com')
      expect(r.short).toBe('DNS error')
      expect(r.detail).toContain('example.com')
    })

    it('substitutes {host} placeholder', () => {
      const r = describeLoadError(-6, 'ERR_CONNECTION_REFUSED', 'https://proxy.example.com/path')
      expect(r.detail).toContain('proxy.example.com')
      expect(r.detail).not.toContain('{host}')
    })

    it('falls back to "this site" when no URL given', () => {
      const r = describeLoadError(-2, 'ERR_FAILED')
      expect(r.detail).toContain('this site')
    })
  })

  describe('unknown fallback', () => {
    it('never returns a blank screen for an unmapped error', () => {
      const r = describeLoadError(-9999, 'ERR_TOTALLY_UNKNOWN', 'https://site.com')
      expect(r.short).toBeTruthy()
      expect(r.headline).toBeTruthy()
      expect(r.detail).toBeTruthy()
    })

    it('strips ERR_ prefix and underscores from unknown net code', () => {
      const r = describeLoadError(-1, 'ERR_SOME_WEIRD_CODE')
      expect(r.short).toBe('some weird code')
    })

    it('includes the raw code when description is empty', () => {
      const r = describeLoadError(-999, '')
      expect(r.short).toBe('Load failed')
      expect(r.detail).toContain('error -999')
    })
  })
})
