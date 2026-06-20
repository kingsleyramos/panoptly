// Friendly text for page-load failures + hover descriptions for the table's
// Browser / Proxy status columns. Shared by the cell badge and the table so the
// wording stays consistent.

export interface LoadError {
  code: number
  description: string
}

const ERROR_LABELS: Record<string, string> = {
  ERR_TOO_MANY_RETRIES: 'Proxy auth failed',
  ERR_PROXY_CONNECTION_FAILED: 'Proxy connection failed',
  ERR_TUNNEL_CONNECTION_FAILED: 'Proxy tunnel failed',
  ERR_PROXY_AUTH_REQUESTED: 'Proxy auth required',
  ERR_NAME_NOT_RESOLVED: 'DNS lookup failed',
  ERR_CONNECTION_TIMED_OUT: 'Connection timed out',
  ERR_TIMED_OUT: 'Timed out',
  ERR_CONNECTION_REFUSED: 'Connection refused',
  ERR_CONNECTION_RESET: 'Connection reset',
  ERR_CONNECTION_CLOSED: 'Connection closed',
  ERR_INTERNET_DISCONNECTED: 'No internet',
  ERR_CERT_AUTHORITY_INVALID: 'Certificate error',
  ERR_CERT_COMMON_NAME_INVALID: 'Certificate error',
  ERR_SSL_PROTOCOL_ERROR: 'SSL error',
  ERR_EMPTY_RESPONSE: 'Empty response',
  ERR_ADDRESS_UNREACHABLE: 'Address unreachable',
}

/** Short, human label for a Chromium load failure. */
export function friendlyLoadError(d: LoadError): string {
  return ERROR_LABELS[d.description] ?? d.description ?? `Load failed (${d.code})`
}

/**
 * Hover description for a Browser-status cell. `key` is the raw browser status
 * (live / loading / idle / dead / error / empty); `loadError` adds the reason.
 */
export function browserStatusTip(key: string, loadError?: LoadError): string {
  switch (key) {
    case 'live':
      return 'Page loaded successfully.'
    case 'loading':
      return 'The page is currently loading.'
    case 'idle':
      return 'Browser is open but no page has been loaded yet.'
    case 'crashed':
      return 'This cell’s renderer crashed — click Relaunch to restart it.'
    case 'dead':
    case 'error':
      return loadError
        ? `Page failed to load — ${friendlyLoadError(loadError)} (${loadError.description}).`
        : 'The last navigation failed to load.'
    case 'empty':
    default:
      return 'No browser is running in this slot.'
  }
}

/**
 * Hover description for a Proxy-status cell. `verified` carries the resolved
 * IP/geo (when healthy); `failMessage` is the already-formatted failure detail.
 */
export function proxyStatusTip(opts: {
  hasProxy: boolean
  checking: boolean
  verified?: { ip?: string; geo?: string }
  dead?: boolean
  failMessage?: string
}): string {
  if (!opts.hasProxy) return 'No proxy is set for this cell — it connects directly.'
  if (opts.dead) return opts.failMessage ?? 'The proxy could not be reached.'
  if (opts.verified) {
    const where = [opts.verified.ip, opts.verified.geo].filter(Boolean).join(' · ')
    return where ? `Proxy verified — exit ${where}.` : 'Proxy verified and reachable.'
  }
  if (opts.checking) return 'Verifying the proxy through the IP-echo endpoint…'
  return 'Proxy not checked yet — launch or Verify to test it.'
}
