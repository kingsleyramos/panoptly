import type { ProxyConfig } from './types'

// Parse a single proxy line. Two formats are accepted:
//   user:pass@host:port   (@ separator — detected by presence of @)
//   host:port:user:pass   (colon-separated; username/password optional)
//
// A malformed line returns valid:false so it can be flagged per-row without
// failing the whole batch (see §4).
export function parseProxyLine(line: string): ProxyConfig {
  const raw = line.trim()

  if (!raw) {
    return { host: '', port: 0, raw, valid: false }
  }

  if (raw.includes('@')) {
    return parseAtFormat(raw)
  }

  return parseColonFormat(raw)
}

function parseAtFormat(raw: string): ProxyConfig {
  // user:pass@host:port — split on last @ to tolerate @ in passwords
  const atIdx = raw.lastIndexOf('@')
  const credPart = raw.slice(0, atIdx)
  const hostPart = raw.slice(atIdx + 1)

  const colonIdx = credPart.indexOf(':')
  const username = colonIdx >= 0 ? credPart.slice(0, colonIdx) : credPart
  const password = colonIdx >= 0 ? credPart.slice(colonIdx + 1) : undefined

  const lastColon = hostPart.lastIndexOf(':')
  if (lastColon < 0) return { host: '', port: 0, raw, valid: false }

  const host = hostPart.slice(0, lastColon)
  const port = parseInt(hostPart.slice(lastColon + 1), 10)

  if (!host || !isValidPort(port)) {
    return { host: '', port: 0, raw, valid: false }
  }

  return { host, port, username: username || undefined, password, raw, valid: true }
}

function parseColonFormat(raw: string): ProxyConfig {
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

  return { host, port, username, password, raw, valid: true }
}

function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= 65535
}
