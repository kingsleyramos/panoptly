/**
 * Parse an IP-echo JSON body into the fields the UI shows. Tolerant of several echo
 * shapes so the endpoint can be swapped without code changes:
 *   - ipapi.co (default):              {ip, city, region, country_name, country_code, …}
 *   - ip.kingsleyramos.dev:           {ip, city, region, country(2-letter), …}
 *   - ip-api.com:                     {query, city, regionName, country, countryCode, …}
 *
 * Two gotchas it handles: the default echo returns `country` as a 2-LETTER CODE (not a
 * name), and `region` as a DEPLOYMENT region ("sfo1") that isn't geographic — both are
 * normalised so the geo string stays clean (e.g. "Los Angeles, US", not
 * "Los Angeles, sfo1, US").
 */
export interface EchoResult {
  ip: string
  geo: string
  countryCode: string
  city: string
  // ── Rich fields (display-only in the inspector's Exit IP section). Like every
  // echo field these are PROXY-CONTROLLABLE, so they are never used for leak
  // detection or any trust decision — only shown. Absent fields normalise to
  // '' / null so the UI can just skip them.
  ipVersion: string
  region: string
  postal: string
  latitude: number | null
  longitude: number | null
  timezone: string
  org: string
  asn: string
  continentCode: string
  inEu: boolean | null
}

const str = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''

const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))
      ? Number(v)
      : null

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/

/**
 * M-5: true only for a syntactically valid IPv4 or IPv6 literal. The echo `ip` field
 * is PROXY-CONTROLLABLE — a transparent/malicious proxy can put anything there — so
 * the exit IP fed into leak detection must be shape-validated; a non-IP value (HTML,
 * an error string, a hostname) is rejected rather than trusted as an exit IP.
 */
export function isValidIp(value: string): boolean {
  const v = value.trim()
  if (IPV4.test(v)) return true
  // IPv6: hex groups + colons only, at most one '::' compression, ≤8 groups, each ≤4
  // hex digits. Permissive enough for real addresses, strict enough to reject text.
  if (!v || !v.includes(':') || !/^[0-9a-fA-F:]+$/.test(v)) return false
  if ((v.match(/::/g)?.length ?? 0) > 1) return false
  const groups = v.split(':').filter((g) => g.length > 0)
  if (groups.some((g) => g.length > 4)) return false
  return v.includes('::') ? groups.length <= 7 : groups.length === 8
}

/** True for a datacenter/deployment region code like "sfo1", "iad1", "fra1" — NOT a
 *  geographic region, so it must not appear in the geo string. */
export function isDeployRegion(region: string): boolean {
  return /^[a-z]{2,4}\d+$/i.test(region.trim())
}

export function parseEchoResponse(data: Record<string, unknown>): EchoResult {
  // M-5: only trust the echo `ip` if it's actually an IP literal — a proxy can forge
  // this field, so a non-IP value is dropped to '' (which leak detection treats as
  // "exit IP unknown" → unverified, never a confident "masked").
  const rawIp = str(data['ip'] ?? data['query'] ?? data['ipAddress']).trim()
  const ip = isValidIp(rawIp) ? rawIp : ''
  const city = str(data['city'])
  // `country` is ambiguous across services: a 2-letter CODE (kingsleyramos, ipapi.co)
  // or a full NAME (ip-api.com). Treat it as a name only when it's not a 2-char code.
  const countryRaw = str(data['country'])
  const countryName = str(data['country_name']) || (/^[A-Za-z]{2}$/.test(countryRaw) ? '' : countryRaw)
  const ccRaw = str(data['country_code'] ?? data['countryCode'] ?? data['country'])
  const countryCode = /^[A-Za-z]{2}$/.test(ccRaw) ? ccRaw.toUpperCase() : ''
  const regionRaw = str(data['region'] ?? data['regionName'])
  const region = isDeployRegion(regionRaw) ? '' : regionRaw
  const countryLabel = countryName || countryCode
  const geo = [city, region, countryLabel].filter(Boolean).join(', ')

  // Rich, display-only extras (tolerant of the ipapi.co / ip-api.com field names).
  const inEuRaw = data['in_eu']
  return {
    ip,
    geo,
    countryCode,
    city,
    ipVersion: str(data['version']) || (ip.includes(':') ? 'IPv6' : ip ? 'IPv4' : ''),
    region,
    postal: str(data['postal'] ?? data['zip']),
    latitude: num(data['latitude'] ?? data['lat']),
    longitude: num(data['longitude'] ?? data['lon'] ?? data['lng']),
    timezone: str(data['timezone'] ?? data['time_zone']),
    org: str(data['org'] ?? data['isp'] ?? data['organization']),
    asn: str(data['asn'] ?? data['as']),
    continentCode: str(data['continent_code'] ?? data['continentCode']),
    inEu: typeof inEuRaw === 'boolean' ? inEuRaw : null,
  }
}
