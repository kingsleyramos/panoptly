import { describe, it, expect } from 'vitest'
import { parseEchoResponse, isDeployRegion, isValidIp } from '../echoParse'

describe('parseEchoResponse', () => {
  it('parses the default echo (ip.kingsleyramos.dev) — code country, deploy region dropped', () => {
    const out = parseEchoResponse({
      ip: '76.171.211.119',
      city: 'Los Angeles',
      region: 'sfo1', // deployment region — must NOT appear in geo
      country: 'US', // 2-letter code, not a name
      latitude: '34.0456',
      longitude: '-118.2694',
      timezone: 'America/Los_Angeles',
    })
    expect(out.ip).toBe('76.171.211.119')
    expect(out.city).toBe('Los Angeles')
    expect(out.countryCode).toBe('US')
    expect(out.geo).toBe('Los Angeles, US') // no "sfo1"
  })

  it('parses ipapi.co — full country name + real geographic region', () => {
    const out = parseEchoResponse({
      ip: '8.8.8.8',
      city: 'Mountain View',
      region: 'California',
      country_name: 'United States',
      country_code: 'US',
    })
    expect(out.ip).toBe('8.8.8.8')
    expect(out.countryCode).toBe('US')
    expect(out.geo).toBe('Mountain View, California, United States')
  })

  it('parses ip-api.com — query as ip, regionName, code', () => {
    const out = parseEchoResponse({
      query: '1.1.1.1',
      city: 'Sydney',
      regionName: 'New South Wales',
      country: 'Australia', // full name here, not a code → countryCode empty
      countryCode: 'AU',
    })
    expect(out.ip).toBe('1.1.1.1')
    expect(out.countryCode).toBe('AU')
    expect(out.geo).toBe('Sydney, New South Wales, Australia')
  })

  it('tolerates missing fields', () => {
    expect(parseEchoResponse({})).toEqual({ ip: '', geo: '', countryCode: '', city: '' })
    expect(parseEchoResponse({ ip: '9.9.9.9' }).geo).toBe('')
  })

  it('isDeployRegion flags datacenter codes, not geographic names', () => {
    for (const r of ['sfo1', 'iad1', 'fra1', 'IAD2']) expect(isDeployRegion(r)).toBe(true)
    for (const r of ['California', 'New South Wales', 'Île-de-France', '']) expect(isDeployRegion(r)).toBe(false)
  })

  // M-5: the proxy-controllable `ip` field is shape-validated before it's trusted.
  it('isValidIp accepts real IPv4/IPv6 and rejects non-IP text', () => {
    for (const ip of ['8.8.8.8', '203.0.113.7', '255.255.255.255', '0.0.0.0', '2001:db8::1', '::1', 'fe80::1'])
      expect(isValidIp(ip)).toBe(true)
    for (const bad of ['', '   ', 'not-an-ip', '999.1.1.1', '1.2.3', '8.8.8.8.8', '<html>', 'example.com', 'ffff::gggg'])
      expect(isValidIp(bad)).toBe(false)
  })

  it('drops a forged non-IP echo `ip` to empty (so leak detection treats it as unknown)', () => {
    expect(parseEchoResponse({ ip: 'totally-not-an-ip' }).ip).toBe('')
    expect(parseEchoResponse({ ip: '<html>error</html>' }).ip).toBe('')
    expect(parseEchoResponse({ ip: '203.0.113.7' }).ip).toBe('203.0.113.7')
  })
})
