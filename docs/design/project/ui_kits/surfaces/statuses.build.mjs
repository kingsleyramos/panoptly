/*
 * Statuses & Errors reference — generator.
 * Data transcribed VERBATIM from the shipped code (cite in each block); nothing invented.
 *   - browser statuses:   src/renderer/src/lib/cellStatus.ts + lib/loadErrors.ts (browserStatusTip)
 *   - load-error catalog:  src/shared/loadErrorCatalog.ts (NET_ERRORS + HTTP_ERRORS)
 *   - result badge color:  src/renderer/src/table/TableView.tsx (resultColor: 2xx green, else amber)
 * Model: the cell VIEWPORT is Chrome itself (incl. Chrome's own native error page); we design no error
 * screens there. Our chrome/footer/inspector/table reflect the state. Basic labeled placeholders below
 * stand in for Chrome's page.
 * Run: node statuses.build.mjs
 */
import { promises as fs } from 'node:fs'

// ── Browser statuses (cellStatus.ts + browserStatusTip) ──────────────────────
const STATUSES = [
  { key: 'live', label: 'Live', color: 'live', glow: true, meaning: 'The current page finished loading successfully.', when: 'Set on did-finish-load.', dot: 'green + pulse/glow' },
  { key: 'loading', label: 'Loading', color: 'loading', glow: true, meaning: 'A page is currently loading.', when: 'Set on did-start-loading.', dot: 'amber + pulse/glow' },
  { key: 'idle', label: 'Idle', color: 'idle', glow: false, meaning: 'Browser is open but no page has been loaded yet.', when: 'A cell launched/restored without a saved URL.', dot: 'gray, no glow' },
  { key: 'dead', label: 'Error', color: 'dead', glow: true, meaning: 'The last navigation failed to load (a real did-fail-load error, or a server 4xx/5xx).', when: 'Navigation failed. The viewport shows Chrome’s native error page; the reason comes from the load-error catalog below.', dot: 'red + glow' },
  { key: 'error', label: 'Error', color: 'dead', glow: true, meaning: 'Explicit error state — rendered identically to "dead".', when: 'Same visual as dead. (Flagged in review: collapse dead + error into one "error".)', dot: 'red + glow' },
  { key: 'crashed', label: 'Crashed', color: 'crashed', glow: true, meaning: 'The renderer process died. The one case where Panoptly shows its own cell content — an underlay revealed when the dead native view is hidden (Chrome has no page to show).', when: 'render-process-gone. Reveals "This cell crashed / Relaunch" and auto-recovers with backoff.', dot: 'purple + glow' },
  { key: 'empty', label: '(empty)', color: 'idle', glow: false, meaning: 'No browser is running in this slot.', when: 'An unused grid position.', dot: 'faint' },
]
// Cell KINDS that aren't a browser status (documented in cell-kinds.html): no-URL placeholder, parked.

// ── Load-error catalog (loadErrorCatalog.ts) ─────────────────────────────────
// short = Browser-column label + viewport placeholder · headline/detail = the catalog copy (shown in the
// table's hover tip). {host} is substituted with the URL host at runtime.
const NET_ERRORS = [
  ['ERR_NAME_NOT_RESOLVED', 'DNS error', "This site can't be reached", "We couldn't find the server for {host}."],
  ['ERR_NAME_RESOLUTION_FAILED', 'DNS error', "This site can't be reached", "We couldn't find the server for {host}."],
  ['ERR_CONNECTION_REFUSED', 'Refused', "This site can't be reached", '{host} refused to connect.'],
  ['ERR_CONNECTION_TIMED_OUT', 'Timed out', "This site can't be reached", '{host} took too long to respond.'],
  ['ERR_TIMED_OUT', 'Timed out', "This site can't be reached", '{host} took too long to respond.'],
  ['ERR_CONNECTION_RESET', 'Reset', "This site can't be reached", 'The connection was reset.'],
  ['ERR_CONNECTION_CLOSED', 'Closed', "This site can't be reached", 'The connection closed unexpectedly.'],
  ['ERR_CONNECTION_ABORTED', 'Aborted', "This site can't be reached", 'The connection was interrupted.'],
  ['ERR_CONNECTION_FAILED', 'Failed', "This site can't be reached", "Couldn't connect to {host}."],
  ['ERR_ADDRESS_UNREACHABLE', 'Unreachable', "This site can't be reached", 'The server at {host} could not be reached.'],
  ['ERR_INTERNET_DISCONNECTED', 'No internet', 'No internet', 'Check your network connection, then reload.'],
  ['ERR_NETWORK_CHANGED', 'Network changed', 'Your network changed', 'The connection changed mid-load. Reload to try again.'],
  ['ERR_EMPTY_RESPONSE', 'Empty response', "This page isn't working", '{host} did not send any data.'],
  ['ERR_PROXY_CONNECTION_FAILED', 'Proxy unreachable', 'Cannot reach the proxy', "This cell's proxy is not responding."],
  ['ERR_TUNNEL_CONNECTION_FAILED', 'Proxy tunnel failed', 'Cannot reach the proxy', 'The proxy refused to open a tunnel to {host}.'],
  ['ERR_PROXY_AUTH_REQUESTED', 'Proxy auth', 'Proxy sign-in needed', 'The proxy needs a username and password.'],
  ['ERR_PROXY_AUTH_UNSUPPORTED', 'Proxy auth', 'Proxy sign-in needed', "The proxy's sign-in method is not supported."],
  ['ERR_TOO_MANY_RETRIES', 'Proxy auth failed', 'Proxy sign-in failed', 'The proxy rejected the username or password.'],
  ['ERR_MANDATORY_PROXY_CONFIGURATION_FAILED', 'Proxy error', 'Proxy setup failed', 'The proxy could not be configured.'],
  ['ERR_CERT_AUTHORITY_INVALID', 'Cert error', "Your connection isn't private", "The certificate for {host} isn't trusted."],
  ['ERR_CERT_COMMON_NAME_INVALID', 'Cert error', "Your connection isn't private", 'The certificate does not match {host}.'],
  ['ERR_CERT_DATE_INVALID', 'Cert expired', "Your connection isn't private", 'The certificate for {host} has expired or is not valid yet.'],
  ['ERR_CERT_REVOKED', 'Cert revoked', "Your connection isn't private", 'The certificate for {host} was revoked.'],
  ['ERR_SSL_PROTOCOL_ERROR', 'SSL error', 'Cannot connect securely', '{host} sent a response Chromium could not read.'],
  ['ERR_SSL_VERSION_OR_CIPHER_MISMATCH', 'SSL mismatch', 'Cannot connect securely', '{host} uses an unsupported security setup.'],
  ['ERR_TOO_MANY_REDIRECTS', 'Redirect loop', "This page isn't redirecting properly", '{host} redirected too many times.'],
  ['ERR_INVALID_HTTP_RESPONSE', 'Bad response', "This page isn't working", '{host} sent a response Chromium could not read.'],
  ['ERR_INVALID_REDIRECT', 'Bad redirect', "This page isn't working", '{host} sent an invalid redirect.'],
  ['ERR_INCOMPLETE_CHUNKED_ENCODING', 'Incomplete', "This page isn't working", '{host} did not finish sending the page.'],
  ['ERR_CONTENT_LENGTH_MISMATCH', 'Incomplete', "This page isn't working", '{host} did not finish sending the page.'],
  ['ERR_BLOCKED_BY_CLIENT', 'Blocked', 'Content blocked', 'The request to {host} was blocked.'],
  ['ERR_BLOCKED_BY_RESPONSE', 'Blocked', 'Content blocked', '{host} blocked this page from loading.'],
  ['ERR_BLOCKED_BY_ADMINISTRATOR', 'Blocked', 'Content blocked', 'An administrator policy blocked {host}.'],
]
const HTTP_ERRORS = [
  [400, 'HTTP 400', 'Bad request', 'The server could not understand the request.'],
  [401, 'HTTP 401', 'Sign-in required', '{host} needs you to sign in.'],
  [403, 'HTTP 403', 'Forbidden', 'You do not have permission to view this page.'],
  [404, 'HTTP 404', 'Page not found', 'The server could not find this page.'],
  [405, 'HTTP 405', 'Method not allowed', 'The server rejected the request method.'],
  [408, 'HTTP 408', 'Request timed out', 'The server timed out waiting for the request.'],
  [410, 'HTTP 410', 'Gone', 'This page was removed.'],
  [429, 'HTTP 429', 'Too many requests', 'Too many requests were sent. Try again later.'],
  [500, 'HTTP 500', 'Server error', 'The server ran into an error.'],
  [501, 'HTTP 501', 'Not implemented', 'The server does not support this request.'],
  [502, 'HTTP 502', 'Bad gateway', 'The upstream server returned an invalid response.'],
  [503, 'HTTP 503', 'Service unavailable', 'The server is temporarily unavailable.'],
  [504, 'HTTP 504', 'Gateway timeout', 'The upstream server did not respond in time.'],
  [511, 'HTTP 511', 'Network sign-in required', 'You may need to sign in to this network.'],
]
// Unlisted 4xx -> "Request failed / The server rejected the request." · Unlisted 5xx -> "Server error /
// The server ran into an error." (describeLoadError fallback).

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// A basic cell-tile placeholder: neutral border, real dot color, and a basic viewport label (Chrome's page).
const tile = (dotColor, nick, bodyLabel, sub) => `<div class="tile"><div class="th"><span class="dot" style="background:var(--color-status-${dotColor});box-shadow:${dotColor === 'idle' ? 'none' : `0 0 7px var(--color-status-${dotColor})`}"></span><span class="tn">${nick}</span></div><div class="tb">${bodyLabel}${sub ? `<span class="tsub">${sub}</span>` : ''}</div></div>`

const statusCards = STATUSES.map((s) =>
  `<div class="card"><div class="chd"><span class="dot" style="background:var(--color-status-${s.color});box-shadow:${s.glow ? `0 0 7px var(--color-status-${s.color})` : 'none'}"></span><b>${s.label}</b><code class="k">${s.key}</code></div><div class="cbd"><p>${esc(s.meaning)}</p><p class="when"><b>When:</b> ${esc(s.when)}</p><p class="dotdesc">Dot: ${s.dot}</p></div></div>`).join('')

// Example viewport placeholders (basic labels standing in for Chrome's native page).
const examples = [
  tile('live', 'persona-ny-01', 'Chrome viewport', 'the live page (HTTP 200)'),
  tile('dead', 'persona-ny-02', 'Chrome error page', 'HTTP 404 · Page not found'),
  tile('dead', 'persona-ldn-03', 'Chrome error page', 'Redirect loop'),
  tile('dead', 'persona-par-04', 'Chrome error page', 'DNS error'),
  tile('dead', 'persona-sgp-05', 'Chrome error page', 'Timed out'),
  tile('dead', 'persona-tok-06', 'Chrome error page', 'HTTP 500 · Server error'),
].join('')

const errRows = (rows, isHttp) => rows.map((r) => {
  const [code, short, headline, detail] = r
  const label = isHttp ? String(code) : esc(code)
  return `<tr><td><span class="chip">${esc(short)}</span></td><td class="c">${label}</td><td class="hl">${esc(headline)}</td><td class="dt">${esc(detail)}</td></tr>`
}).join('')

const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Statuses & Errors · Panoptly Surfaces</title>
<link rel="stylesheet" href="../../design-language/dist/tokens.css">
<style>
*{box-sizing:border-box}body{margin:0;font-family:var(--font-family-ui);background:var(--color-bg-app);color:var(--color-text-primary);-webkit-font-smoothing:antialiased}
a{color:var(--color-accent);text-decoration:none}
.top{position:sticky;top:0;z-index:10;display:flex;align-items:center;gap:14px;height:52px;padding:0 20px;background:var(--color-surface-chrome);border-bottom:1px solid var(--color-border-default)}
.top .home{color:var(--color-text-secondary);font-size:var(--font-size-md)}.top h1{font-size:var(--font-size-lg);font-weight:var(--font-weight-semibold);margin:0}
.tag{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:.5px;color:var(--color-text-tertiary);border:1px solid var(--color-border-default);border-radius:var(--radius-full);padding:2px 9px}
.sp{flex:1}.seg{display:flex;gap:2px;padding:2px;background:var(--color-btn-bg);border:1px solid var(--color-border-default);border-radius:var(--radius-lg)}
.seg button{height:22px;padding:0 10px;border:0;background:transparent;color:var(--color-text-secondary);font:inherit;font-size:var(--font-size-sm);border-radius:var(--radius-md);cursor:pointer}
.seg button[aria-pressed=true]{background:var(--color-accent-strong);color:#fff}
.wrap{max-width:1040px;margin:0 auto;padding:26px 22px 90px}
.lead{color:var(--color-text-secondary);font-size:var(--font-size-md);line-height:1.6;max-width:820px}
.note{margin:14px 0 0;padding:12px 14px;border-radius:var(--radius-md);background:var(--color-accent-soft);border:1px solid var(--color-accent-border);font-size:var(--font-size-base);line-height:1.55}
h2{font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:.7px;font-weight:var(--font-weight-bold);color:var(--color-text-tertiary);margin:34px 0 12px;padding-bottom:7px;border-bottom:1px solid var(--color-border-subtle)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px}
.card{background:var(--color-surface-cell);border:1px solid var(--color-border-default);border-radius:var(--radius-xl);overflow:hidden}
.chd{display:flex;align-items:center;gap:8px;padding:11px 13px;border-bottom:1px solid var(--color-border-subtle)}
.chd b{font-size:var(--font-size-md)}.chd .k{margin-left:auto;font-family:var(--font-family-mono);font-size:var(--font-size-xs);color:var(--color-text-tertiary)}
.cbd{padding:11px 13px;font-size:var(--font-size-base);color:var(--color-text-secondary);line-height:1.5}
.cbd p{margin:0 0 6px}.cbd .when,.cbd .dotdesc{font-size:var(--font-size-sm)}.cbd .dotdesc{color:var(--color-text-tertiary)}
.dot{width:7px;height:7px;border-radius:50%;flex:none}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.tile{border:1px solid var(--color-border-default);border-radius:var(--radius-xl);overflow:hidden;background:var(--color-surface-cell)}
.th{display:flex;align-items:center;gap:6px;height:28px;padding:0 8px;background:var(--color-surface-hover);border-bottom:1px solid var(--color-border-subtle)}
.tn{font-family:var(--font-family-mono);font-size:10.5px;font-weight:600;letter-spacing:-.3px}
.tb{height:78px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:var(--color-canvas);color:var(--color-text-tertiary);font-size:11px;text-align:center;padding:8px}
.tb .tsub{font-family:var(--font-family-mono);font-size:9.5px;color:var(--color-text-secondary)}
table{width:100%;border-collapse:collapse;font-size:var(--font-size-base);background:var(--color-surface-cell);border:1px solid var(--color-border-default);border-radius:var(--radius-lg);overflow:hidden}
th{text-align:left;padding:9px 12px;font-size:var(--font-size-xs);text-transform:uppercase;letter-spacing:.5px;color:var(--color-text-tertiary);background:var(--color-surface-hover);border-bottom:1px solid var(--color-border-default);font-weight:var(--font-weight-bold)}
td{padding:8px 12px;border-bottom:1px solid var(--color-border-subtle);vertical-align:top;color:var(--color-text-secondary);line-height:1.45}
tr:last-child td{border-bottom:0}
td.c{font-family:var(--font-family-mono);color:var(--color-text-primary);white-space:nowrap}
td.hl{color:var(--color-text-primary)}td.dt{font-size:var(--font-size-sm)}
.chip{display:inline-block;font-family:var(--font-family-mono);font-size:9px;font-weight:700;padding:2px 6px;border-radius:5px;color:var(--color-status-dead);background:color-mix(in srgb,var(--color-status-dead) 14%,transparent);white-space:nowrap}
.badge2{font-family:var(--font-family-mono);font-weight:700;font-size:9.5px;padding:2px 6px;border-radius:var(--radius-sm);background:var(--color-canvas);border:1px solid var(--color-border-subtle)}
.crash{width:220px;border:1px solid var(--color-border-default);border-radius:var(--radius-xl);overflow:hidden}
.crash .cb{height:96px;background:color-mix(in srgb,var(--color-status-crashed) 7%,var(--color-surface-cell));display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:5px;padding:0 14px}
.crash .cb b{color:var(--color-text-primary);font-size:var(--font-size-md)}.crash .cb span{font-size:var(--font-size-sm);color:var(--color-text-secondary)}
.btn{display:inline-flex;height:26px;padding:0 10px;align-items:center;border-radius:var(--radius-lg);background:var(--color-accent-strong);color:#fff;font-size:var(--font-size-base);font-weight:600;border:0}
</style></head>
<body>
<div class="top"><a class="home" href="index.html">‹ Surfaces</a><h1>Statuses &amp; Errors</h1><span class="tag">reference</span><div class="sp"></div>
<div class="seg"><button data-t="dark" onclick="st('dark')">Dark</button><button data-t="light" onclick="st('light')">Light</button></div></div>
<div class="wrap">
  <p class="lead">Every cell status and load outcome, grounded in code. <b>The cell viewport is Chrome itself</b> — on a 404, redirect loop, timeout, etc. it shows <b>Chrome's own built-in error page</b>. Panoptly designs <b>no</b> error screens in the viewport; our chrome strip, footer, inspector, and table reflect the state. The placeholders below carry a <b>basic label</b> standing in for Chrome's page.</p>
  <div class="note"><b>Model:</b> viewport = Chrome (incl. its native error pages) · our UI (dot, footer, inspector, table) = the status signal. Panoptly draws nothing on top of the viewport; the only case it shows its own cell content is <b>crashed</b> — an <b>underlay</b> revealed when the dead native view is hidden (Chrome has no page to show). Source: <code>cellStatus.ts</code>, <code>loadErrorCatalog.ts</code>, <code>CellTile.tsx</code>.</div>

  <h2>Browser statuses · meaning &amp; conditions</h2>
  <div class="grid">${statusCards}</div>

  <h2>Viewport = Chrome's page (basic labeled placeholders)</h2>
  <div class="tiles">${examples}</div>

  <h2>The crashed underlay</h2>
  <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
    <div class="crash"><div class="th"><span class="dot" style="background:var(--color-status-crashed);box-shadow:0 0 7px var(--color-status-crashed)"></span><span class="tn">persona-tok-02</span></div><div class="cb"><b>This cell crashed</b><span>The renderer stopped responding. Relaunch to recover.</span><button class="btn">Reload</button></div></div>
    <p class="lead" style="flex:1;min-width:260px">This is not painted on top of Chrome — it's an <b>underlay</b>. The DOM cell content always sits <i>behind</i> the native browser view; when the renderer <i>process</i> dies, Panoptly hides the dead native view (<code>setBodyVisible(false)</code>) and the DOM beneath shows through with this recovery message. Copy varies: <i>"Reloading automatically (attempt N of M)."</i> · <i>"Recovery failed after M attempts. Relaunch to recover."</i> · <i>"The renderer stopped responding. Relaunch to recover."</i></p>
  </div>

  <h2>Table "Request result" badge</h2>
  <p class="lead">The Table view's Request-result column shows the raw HTTP code, colored by <code>resultColor</code>: <span class="badge2" style="color:var(--color-status-live)">200</span> <span class="badge2" style="color:var(--color-status-live)">204</span> (2xx = green) · <span class="badge2" style="color:var(--color-status-loading)">301</span> <span class="badge2" style="color:var(--color-status-loading)">404</span> <span class="badge2" style="color:var(--color-status-loading)">500</span> (everything else = amber).</p>

  <h2>Load-error catalog · HTTP statuses <span style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--color-text-tertiary)">(loadErrorCatalog.ts — shown as the Browser-status label + hover tip)</span></h2>
  <table><thead><tr><th style="width:14%">Label</th><th style="width:10%">Code</th><th style="width:24%">Headline</th><th>Detail</th></tr></thead><tbody>${errRows(HTTP_ERRORS, true)}</tbody></table>
  <p class="lead" style="margin-top:8px;font-size:var(--font-size-sm)">Any unlisted 4xx → "Request failed / The server rejected the request." · unlisted 5xx → "Server error / The server ran into an error."</p>

  <h2>Load-error catalog · network / proxy / TLS <span style="text-transform:none;letter-spacing:0;font-weight:400;color:var(--color-text-tertiary)">(no HTTP status)</span></h2>
  <table><thead><tr><th style="width:14%">Label</th><th style="width:24%">Chromium code</th><th style="width:22%">Headline</th><th>Detail</th></tr></thead><tbody>${errRows(NET_ERRORS, false)}</tbody></table>
  <p class="lead" style="margin-top:8px;font-size:var(--font-size-sm)"><code>{host}</code> is replaced with the URL host at runtime. Unmapped codes keep the raw Chromium string so a failure is never blank.</p>
</div>
<script>function st(t){document.documentElement.dataset.theme=t==='light'?'light':'';document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));localStorage.setItem('gTheme',t)}st(localStorage.getItem('gTheme')||'dark');</script>
</body></html>
`

await fs.writeFile(new URL('./statuses-and-errors.html', import.meta.url), html)
console.log('✓ wrote statuses-and-errors.html —', STATUSES.length, 'statuses,', HTTP_ERRORS.length, 'HTTP +', NET_ERRORS.length, 'net errors')
