/**
 * Headers for the IP-echo verification fetch (proxy + direct cell verification).
 *
 * The echo request must NOT look like a browser. ipapi.co (the default endpoint)
 * sits behind Cloudflare, which serves a "Just a moment…" 403 challenge to any
 * browser-like User-Agent — including Electron's net.fetch default and the app's
 * DESKTOP_UA — but lets recognised API clients (curl, etc.) through with a clean
 * JSON 200. A browser UA on the echo fetch is exactly what left the direct Exit IP
 * blank (stuck on "Verifying…"). kingsleyramos and other echoes accept any UA, so
 * an API-client UA is safe across endpoints. Verified empirically via
 * `npm run probe:echo` (scripts/probe-echo.js).
 *
 * This is the verification fetch ONLY — page navigation still uses the real
 * MOBILE_UA / DESKTOP_UA so sites see a normal browser.
 */
export const ECHO_CLIENT_UA = 'curl/8.0.1'

export const ECHO_HEADERS: Record<string, string> = {
  'User-Agent': ECHO_CLIENT_UA,
  Accept: 'application/json',
}

/** True if a User-Agent string looks like a web browser (would trip Cloudflare's
 *  bot challenge on ipapi.co). Used to guard the echo UA against regressing to a
 *  browser string. */
export function isBrowserUa(ua: string): boolean {
  return /\b(Mozilla|Chrome|Safari|Gecko|AppleWebKit|Edg|Firefox)\b/i.test(ua)
}
