// Single source of truth for page-load failure copy, shared by main (the in-cell
// Chrome-style error overlay) and the renderer (the Browser column label + hover).
//
// `short`    — terse outcome for the Browser column (e.g. "DNS error", "HTTP 404").
// `headline` — the in-cell error page title (e.g. "This site can't be reached").
// `detail`   — one plain sentence on what went wrong (in-cell body + column tooltip).
//
// Copy is deliberately em-dash-free. `{host}` is substituted with the URL's host.
// Anything not mapped still returns the raw Chromium code, so a failure is NEVER a
// blank screen.

export interface LoadErrorInfo {
  short: string
  headline: string
  detail: string
}

// Keyed by Chromium's error description string (the `errorDescription` from
// did-fail-load, e.g. "ERR_NAME_NOT_RESOLVED"). Network, proxy, TLS, protocol,
// and content-blocking failures — none of these carry an HTTP status.
const NET_ERRORS: Record<string, LoadErrorInfo> = {
  ERR_NAME_NOT_RESOLVED: { short: 'DNS error', headline: "This site can't be reached", detail: "We couldn't find the server for {host}." },
  ERR_NAME_RESOLUTION_FAILED: { short: 'DNS error', headline: "This site can't be reached", detail: "We couldn't find the server for {host}." },
  ERR_CONNECTION_REFUSED: { short: 'Refused', headline: "This site can't be reached", detail: '{host} refused to connect.' },
  ERR_CONNECTION_TIMED_OUT: { short: 'Timed out', headline: "This site can't be reached", detail: '{host} took too long to respond.' },
  ERR_TIMED_OUT: { short: 'Timed out', headline: "This site can't be reached", detail: '{host} took too long to respond.' },
  ERR_CONNECTION_RESET: { short: 'Reset', headline: "This site can't be reached", detail: 'The connection was reset.' },
  ERR_CONNECTION_CLOSED: { short: 'Closed', headline: "This site can't be reached", detail: 'The connection closed unexpectedly.' },
  ERR_CONNECTION_ABORTED: { short: 'Aborted', headline: "This site can't be reached", detail: 'The connection was interrupted.' },
  ERR_CONNECTION_FAILED: { short: 'Failed', headline: "This site can't be reached", detail: "Couldn't connect to {host}." },
  ERR_ADDRESS_UNREACHABLE: { short: 'Unreachable', headline: "This site can't be reached", detail: 'The server at {host} could not be reached.' },
  ERR_INTERNET_DISCONNECTED: { short: 'No internet', headline: 'No internet', detail: 'Check your network connection, then reload.' },
  ERR_NETWORK_CHANGED: { short: 'Network changed', headline: 'Your network changed', detail: 'The connection changed mid-load. Reload to try again.' },
  ERR_EMPTY_RESPONSE: { short: 'Empty response', headline: "This page isn't working", detail: '{host} did not send any data.' },
  ERR_PROXY_CONNECTION_FAILED: { short: 'Proxy unreachable', headline: 'Cannot reach the proxy', detail: "This cell's proxy is not responding." },
  ERR_TUNNEL_CONNECTION_FAILED: { short: 'Proxy tunnel failed', headline: 'Cannot reach the proxy', detail: 'The proxy refused to open a tunnel to {host}.' },
  ERR_PROXY_AUTH_REQUESTED: { short: 'Proxy auth', headline: 'Proxy sign-in needed', detail: 'The proxy needs a username and password.' },
  ERR_PROXY_AUTH_UNSUPPORTED: { short: 'Proxy auth', headline: 'Proxy sign-in needed', detail: "The proxy's sign-in method is not supported." },
  ERR_TOO_MANY_RETRIES: { short: 'Proxy auth failed', headline: 'Proxy sign-in failed', detail: 'The proxy rejected the username or password.' },
  ERR_MANDATORY_PROXY_CONFIGURATION_FAILED: { short: 'Proxy error', headline: 'Proxy setup failed', detail: 'The proxy could not be configured.' },
  ERR_CERT_AUTHORITY_INVALID: { short: 'Cert error', headline: "Your connection isn't private", detail: "The certificate for {host} isn't trusted." },
  ERR_CERT_COMMON_NAME_INVALID: { short: 'Cert error', headline: "Your connection isn't private", detail: 'The certificate does not match {host}.' },
  ERR_CERT_DATE_INVALID: { short: 'Cert expired', headline: "Your connection isn't private", detail: 'The certificate for {host} has expired or is not valid yet.' },
  ERR_CERT_REVOKED: { short: 'Cert revoked', headline: "Your connection isn't private", detail: 'The certificate for {host} was revoked.' },
  ERR_SSL_PROTOCOL_ERROR: { short: 'SSL error', headline: 'Cannot connect securely', detail: '{host} sent a response Chromium could not read.' },
  ERR_SSL_VERSION_OR_CIPHER_MISMATCH: { short: 'SSL mismatch', headline: 'Cannot connect securely', detail: '{host} uses an unsupported security setup.' },
  ERR_TOO_MANY_REDIRECTS: { short: 'Redirect loop', headline: "This page isn't redirecting properly", detail: '{host} redirected too many times.' },
  ERR_INVALID_HTTP_RESPONSE: { short: 'Bad response', headline: "This page isn't working", detail: '{host} sent a response Chromium could not read.' },
  ERR_INVALID_REDIRECT: { short: 'Bad redirect', headline: "This page isn't working", detail: '{host} sent an invalid redirect.' },
  ERR_INCOMPLETE_CHUNKED_ENCODING: { short: 'Incomplete', headline: "This page isn't working", detail: '{host} did not finish sending the page.' },
  ERR_CONTENT_LENGTH_MISMATCH: { short: 'Incomplete', headline: "This page isn't working", detail: '{host} did not finish sending the page.' },
  ERR_BLOCKED_BY_CLIENT: { short: 'Blocked', headline: 'Content blocked', detail: 'The request to {host} was blocked.' },
  ERR_BLOCKED_BY_RESPONSE: { short: 'Blocked', headline: 'Content blocked', detail: '{host} blocked this page from loading.' },
  ERR_BLOCKED_BY_ADMINISTRATOR: { short: 'Blocked', headline: 'Content blocked', detail: 'An administrator policy blocked {host}.' },
}

// Keyed by HTTP status. Anything not listed falls back to a generic 4xx/5xx below.
const HTTP_ERRORS: Record<number, LoadErrorInfo> = {
  400: { short: 'HTTP 400', headline: 'Bad request', detail: 'The server could not understand the request.' },
  401: { short: 'HTTP 401', headline: 'Sign-in required', detail: '{host} needs you to sign in.' },
  403: { short: 'HTTP 403', headline: 'Forbidden', detail: 'You do not have permission to view this page.' },
  404: { short: 'HTTP 404', headline: 'Page not found', detail: 'The server could not find this page.' },
  405: { short: 'HTTP 405', headline: 'Method not allowed', detail: 'The server rejected the request method.' },
  408: { short: 'HTTP 408', headline: 'Request timed out', detail: 'The server timed out waiting for the request.' },
  410: { short: 'HTTP 410', headline: 'Gone', detail: 'This page was removed.' },
  429: { short: 'HTTP 429', headline: 'Too many requests', detail: 'Too many requests were sent. Try again later.' },
  500: { short: 'HTTP 500', headline: 'Server error', detail: 'The server ran into an error.' },
  501: { short: 'HTTP 501', headline: 'Not implemented', detail: 'The server does not support this request.' },
  502: { short: 'HTTP 502', headline: 'Bad gateway', detail: 'The upstream server returned an invalid response.' },
  503: { short: 'HTTP 503', headline: 'Service unavailable', detail: 'The server is temporarily unavailable.' },
  504: { short: 'HTTP 504', headline: 'Gateway timeout', detail: 'The upstream server did not respond in time.' },
  511: { short: 'HTTP 511', headline: 'Network sign-in required', detail: 'You may need to sign in to this network.' },
}

/** Best-effort host for the {host} placeholder; falls back to the raw URL. */
function hostOf(url?: string): string {
  if (!url) return 'this site'
  try {
    return new URL(url).host || url
  } catch {
    return url
  }
}

/**
 * Resolve a page-load failure to display copy. `description` is either a Chromium
 * error string ("ERR_…") or "HTTP {n}"; `code` is the numeric error/HTTP code.
 * Always returns something — unmapped failures keep the raw code so nothing is blank.
 */
export function describeLoadError(code: number, description: string, url?: string): LoadErrorInfo {
  const host = hostOf(url)
  const fill = (info: LoadErrorInfo): LoadErrorInfo => ({
    short: info.short,
    headline: info.headline,
    detail: info.detail.replace('{host}', host),
  })

  const desc = (description || '').trim()

  // HTTP status path: description is "HTTP {n}" and code carries the status.
  if (/^HTTP\s+\d+$/i.test(desc) || (code >= 400 && code < 600)) {
    const status = code >= 400 && code < 600 ? code : parseInt(desc.replace(/\D/g, ''), 10)
    if (HTTP_ERRORS[status]) return fill(HTTP_ERRORS[status])
    const server = status >= 500
    return fill({
      short: `HTTP ${status}`,
      headline: server ? 'Server error' : 'Request failed',
      detail: server ? 'The server ran into an error.' : 'The server rejected the request.',
    })
  }

  // Chromium net-error path.
  if (NET_ERRORS[desc]) return fill(NET_ERRORS[desc])

  // Unknown: keep the raw code visible so it is never a blank screen.
  return fill({
    short: desc ? desc.replace(/^ERR_/, '').replace(/_/g, ' ').toLowerCase() : 'Load failed',
    headline: "This page couldn't load",
    detail: `Something went wrong loading {host}${desc ? ` (${desc})` : code ? ` (error ${code})` : ''}.`,
  })
}
