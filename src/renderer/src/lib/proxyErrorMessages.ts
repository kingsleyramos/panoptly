import type { CellProxyVerifiedPayload } from '../../../shared/types'

/**
 * Returns a human-readable, actionable error message for a failed proxy
 * verification. More specific than "Unreachable" — tells the user what to do.
 */
export function getProxyErrorMessage(v: CellProxyVerifiedPayload): string {
  if (!v.dead) return ''

  switch (v.errorType) {
    case 'timeout':
      return [
        'Verification timed out after 12s.',
        'The proxy may be slow, overloaded, or blocking the IP-echo endpoint.',
        'Try: re-verify, switch to a faster proxy, or change the proxy verification URL in settings.',
      ].join('\n')

    case 'auth':
      return [
        `Authentication failed (${v.errorDetail ?? 'HTTP 407'}).`,
        'The proxy requires credentials but rejected them.',
        'Try: check the username and password in the proxy line — expected format: user:pass@host:port',
      ].join('\n')

    case 'http':
      return [
        `Proxy returned ${v.errorDetail ?? 'an error response'}.`,
        'The proxy connected but the IP-echo endpoint returned an error.',
        'Try: check the proxy verification URL in settings, or verify the proxy allows outbound HTTPS.',
      ].join('\n')

    case 'network':
      return [
        `Network error: ${v.errorDetail ?? 'connection failed'}.`,
        'The proxy host is unreachable from this machine.',
        'Try: check the host and port, confirm the proxy is running, or try from a different network.',
      ].join('\n')

    default:
      return [
        'Proxy verification failed.',
        'The proxy may be unreachable, have wrong credentials, or block the IP-echo endpoint.',
        'Try: re-verify with the ✓ button, or click Verify All in the Config panel.',
      ].join('\n')
  }
}

/** Short one-line label for compact display (cell chrome badge, table cell) */
export function getProxyErrorLabel(v: CellProxyVerifiedPayload): string {
  if (!v.dead) return ''
  switch (v.errorType) {
    case 'timeout':  return 'Timed out'
    case 'auth':     return 'Auth failed'
    case 'http':     return v.errorDetail ?? 'HTTP error'
    case 'network':  return 'Unreachable'
    default:         return 'Failed'
  }
}
