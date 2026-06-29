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
}

const str = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : ''

/** True for a datacenter/deployment region code like "sfo1", "iad1", "fra1" — NOT a
 *  geographic region, so it must not appear in the geo string. */
export function isDeployRegion(region: string): boolean {
  return /^[a-z]{2,4}\d+$/i.test(region.trim())
}

export function parseEchoResponse(data: Record<string, unknown>): EchoResult {
  const ip = str(data['ip'] ?? data['query'] ?? data['ipAddress'])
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
  return { ip, geo, countryCode, city }
}
