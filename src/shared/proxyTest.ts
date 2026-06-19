// Pure helpers for the pre-launch proxy health test (M13). The probing itself
// runs in main (needs an Electron session); these summarize/format the results
// and are unit-tested.

import type { ProxyTestResult } from './types'

export interface ProxyTestSummary {
  total: number
  ok: number
  failed: number
}

export function summarizeProxyTests(results: ProxyTestResult[]): ProxyTestSummary {
  const ok = results.filter((r) => r.ok).length
  return { total: results.length, ok, failed: results.length - ok }
}

/** Short human label for a result, e.g. "203.0.113.5 · 412 ms" or "auth failed". */
export function formatProxyTestResult(r: ProxyTestResult): string {
  if (r.ok) {
    const ms = r.latencyMs != null ? ` · ${r.latencyMs} ms` : ''
    return `${r.ip || 'reachable'}${ms}`
  }
  switch (r.error) {
    case 'invalid':
      return 'invalid format'
    case 'auth':
      return 'auth failed'
    case 'http':
      return 'bad response'
    case 'timeout':
      return 'timed out'
    default:
      return 'unreachable'
  }
}
