import type { ProxyConfig, ProxyScheme } from './types'

// Parse a single proxy line. An optional scheme prefix is accepted, then one of
// two credential formats:
//   [scheme://]user:pass@host:port   (@ separator — detected by presence of @)
//   [scheme://]host:port:user:pass   (colon-separated; username/password optional)
// scheme ∈ http|https|socks5|socks4 (default http). A malformed line returns
// valid:false so it can be flagged per-row without failing the whole batch.
// Both formats accept a bracketed IPv6 host: [2001:db8::1]:port.
const SCHEME_RE = /^(socks5|socks4|https|http):\/\//i

export function parseProxyLine(line: string): ProxyConfig {
  const original = line.trim()
  if (!original) {
    return { host: '', port: 0, raw: original, valid: false }
  }

  let body = original
  let scheme: ProxyScheme = 'http'
  const m = original.match(SCHEME_RE)
  if (m) {
    scheme = m[1].toLowerCase() as ProxyScheme
    body = original.slice(m[0].length)
  }

  const result = body.includes('@') ? parseAtFormat(body) : parseColonFormat(body)
  result.raw = original // keep the full original line (with any scheme prefix)
  // Only record a non-default scheme, so plain HTTP proxies keep their old shape.
  if (result.valid && scheme !== 'http') result.scheme = scheme
  return result
}

function parseAtFormat(raw: string): ProxyConfig {
  // user:pass@host:port — split on last @ to tolerate @ in passwords
  const atIdx = raw.lastIndexOf('@')
  const credPart = raw.slice(0, atIdx)
  const hostPart = raw.slice(atIdx + 1)

  const colonIdx = credPart.indexOf(':')
  const username = colonIdx >= 0 ? credPart.slice(0, colonIdx) : credPart
  const password = colonIdx >= 0 ? credPart.slice(colonIdx + 1) : undefined

  // Handle bracketed IPv6 host: [2001:db8::1]:port
  let host: string
  let port: number
  if (hostPart.startsWith('[')) {
    const closeBracket = hostPart.indexOf(']')
    if (closeBracket < 0) return { host: '', port: 0, raw, valid: false }
    host = hostPart.slice(1, closeBracket)
    const portStr = hostPart.slice(closeBracket + 1)
    if (!portStr.startsWith(':')) return { host: '', port: 0, raw, valid: false }
    port = parseInt(portStr.slice(1), 10)
  } else {
    const lastColon = hostPart.lastIndexOf(':')
    if (lastColon < 0) return { host: '', port: 0, raw, valid: false }
    host = hostPart.slice(0, lastColon)
    port = parseInt(hostPart.slice(lastColon + 1), 10)
  }

  if (!host || !isValidPort(port)) {
    return { host: '', port: 0, raw, valid: false }
  }

  return { host, port, username: username || undefined, password, raw, valid: true }
}

function parseColonFormat(raw: string): ProxyConfig {
  // Handle bracketed IPv6 host: [2001:db8::1]:port  or  [2001:db8::1]:port:user:pass
  if (raw.startsWith('[')) {
    const closeBracket = raw.indexOf(']')
    if (closeBracket < 0) return { host: '', port: 0, raw, valid: false }
    const host = raw.slice(1, closeBracket)
    const rest = raw.slice(closeBracket + 1) // ":port" or ":port:user:pass"
    if (!rest.startsWith(':')) return { host: '', port: 0, raw, valid: false }
    const remainingParts = rest.slice(1).split(':')
    const port = parseInt(remainingParts[0], 10)
    if (!host || !isValidPort(port)) return { host: '', port: 0, raw, valid: false }
    const username = remainingParts[1] || undefined
    const password = remainingParts[2] || undefined
    // Three-part (host:user only, no password field) = credential-less by design
    const noPassword: true | undefined =
      username !== undefined && remainingParts.length === 2 ? true : undefined
    return { host, port, username, password, noPassword, raw, valid: true }
  }

  // host:port  or  host:port:user:pass
  const parts = raw.split(':')
  if (parts.length < 2) return { host: '', port: 0, raw, valid: false }

  const host = parts[0]
  const port = parseInt(parts[1], 10)

  if (!host || !isValidPort(port)) {
    return { host: '', port: 0, raw, valid: false }
  }

  const username = parts[2] || undefined
  const password = parts[3] || undefined
  // host:port:user with no password field (exactly 3 parts) = credential-less by design
  const noPassword: true | undefined =
    username !== undefined && parts.length === 3 ? true : undefined

  return { host, port, username, password, noPassword, raw, valid: true }
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535
}
