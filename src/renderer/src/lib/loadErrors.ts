// Friendly text for page-load failures + hover descriptions for the table's
// Browser / Proxy status columns. Shared by the cell badge and the table so the
// wording stays consistent.

import { describeLoadError } from '../../../shared/loadErrorCatalog'

export interface LoadError {
  code: number
  description: string
}

/** Short, human label for a Chromium load failure (shared catalog). */
export function friendlyLoadError(d: LoadError): string {
  return describeLoadError(d.code, d.description).short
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
    case 'error': {
      if (!loadError) return 'The last navigation failed to load.'
      const info = describeLoadError(loadError.code, loadError.description)
      return `${info.headline}. ${info.detail} (${loadError.description})`
    }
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
