#!/usr/bin/env electron
// Integration probe for IP-echo verification — run with Electron, NOT plain node:
//   npm run probe:echo
//
// Reproduces the DIRECT-cell verify fetch (main-process net.fetch) against the
// configured echo endpoint using the EXACT headers the app sends (ECHO_HEADERS),
// plus a few comparison header sets. This is the empirical test behind the
// "direct Exit IP stuck on Verifying…" fix: ipapi.co's Cloudflare 403s browser-like
// User-Agents but lets API clients (curl) through. A passing run prints a real IP
// for the app's header set; a regression (browser UA) prints a 403 "Just a moment…".
const { app, net } = require('electron')

// Kept in sync with src/shared/echoFetch.ts (this script can't import TS directly).
const ECHO_HEADERS = { 'User-Agent': 'curl/8.0.1', Accept: 'application/json' }
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const ENDPOINTS = ['https://ipapi.co/json/', 'https://ip.kingsleyramos.dev/json']
const CASES = [
  { name: 'app ECHO_HEADERS (curl UA) — should WORK', headers: ECHO_HEADERS },
  { name: 'browser UA — should 403 on ipapi.co', headers: { 'User-Agent': BROWSER_UA, Accept: 'application/json' } },
  { name: 'net.fetch default UA', headers: {} },
]

async function probe(url, c) {
  try {
    const started = Date.now()
    const res = await Promise.race([
      net.fetch(url, { headers: c.headers }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('__TIMEOUT__')), 12000)),
    ])
    const ms = Date.now() - started
    const text = await res.text()
    let ip = ''
    try { ip = JSON.parse(text).ip || '' } catch { /* non-JSON (e.g. Cloudflare HTML) */ }
    const verdict = ip ? `IP=${ip}` : `NO IP (body: ${text.slice(0, 48).replace(/\s+/g, ' ')}…)`
    console.log(`  ${res.ok && ip ? '✓' : '✗'} [${c.name}] status=${res.status} ${ms}ms ${verdict}`)
  } catch (err) {
    console.log(`  ✗ [${c.name}] ERROR: ${err && err.message ? err.message : String(err)}`)
  }
}

app.whenReady().then(async () => {
  let anyAppHeaderOk = false
  for (const url of ENDPOINTS) {
    console.log(`\n=== ${url} ===`)
    for (const c of CASES) {
      await probe(url, c)
    }
    // Track whether the app's real header set works on the default endpoint.
    if (url === ENDPOINTS[0]) {
      try {
        const res = await net.fetch(url, { headers: ECHO_HEADERS })
        const ip = (await res.json().catch(() => ({}))).ip
        anyAppHeaderOk = !!ip
      } catch { /* leave false */ }
    }
  }
  console.log(`\n[probe] app header set on ${ENDPOINTS[0]}: ${anyAppHeaderOk ? 'WORKING ✓' : 'BROKEN ✗'}`)
  app.exit(anyAppHeaderOk ? 0 : 1)
})
