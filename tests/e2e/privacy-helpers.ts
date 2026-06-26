// Helpers for the outbound-traffic / privacy pass (outbound-traffic.spec.ts).
// A proxy tool must make NO network calls except to the proxies/endpoints the
// user configured. We instrument the MAIN process so every outbound request is
// recorded — at the Chromium layer (session.webRequest, on the default session
// AND every cell partition via a fromPartition hook) and at the Node layer
// (dns.lookup + net.Socket.connect for any main-process raw networking) — then
// drive a normal session and assert only loopback (the configured stubs) is hit.
// Measurement only, no app changes. Findings APPEND to the security-findings
// markdown file under a local scratch dir.
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { ElectronApplication } from '@playwright/test'

export interface NetEvent { host: string; scheme: string; via: string; detail: string }

/** Install the outbound monitor in main. Call right after boot, BEFORE launching
 *  any cell, so the fromPartition hook attaches a webRequest recorder to every
 *  cell session as it is created. */
export async function installNetMonitor(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ session }) => {
    const g = globalThis as unknown as { __net?: { events: NetEvent[] }; __netAttach?: (p: string) => void }
    if (g.__net) return
    g.__net = { events: [] }
    interface NetEvent { host: string; scheme: string; via: string; detail: string }
    const rec = (host: string, scheme: string, via: string, detail: string): void => {
      if (!host) return
      g.__net!.events.push({ host, scheme, via, detail: detail.slice(0, 160) })
    }
    const recUrl = (url: string, via: string): void => {
      try {
        const u = new URL(url)
        if (!/^(https?|wss?|ftp):$/.test(u.protocol)) return // ignore data:/blob:/devtools:/chrome:
        rec(u.host, u.protocol.replace(':', ''), via, url)
      } catch { /* non-URL */ }
    }
    // Use OBSERVATIONAL events (no blocking callback): the app already owns the
    // single onBeforeRequest / onBeforeSendHeaders listeners on cell sessions
    // (src/main/index.ts:1685,1694), so registering those would clobber its
    // session hardening (and get clobbered back). onSendHeaders fires for every
    // request that goes out; onErrorOccurred catches attempts that fail before
    // that (DNS/connect) — together they see every outbound destination.
    const filter = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }
    const attach = (ses: { webRequest: { onSendHeaders: (f: unknown, cb: unknown) => void; onErrorOccurred: (f: unknown, cb: unknown) => void }; __mon?: boolean } | undefined, tag: string): void => {
      if (!ses || ses.__mon) return
      ses.__mon = true
      ses.webRequest.onSendHeaders(filter as unknown, ((d: { url: string }) => recUrl(d.url, tag)) as unknown)
      ses.webRequest.onErrorOccurred(filter as unknown, ((d: { url: string }) => recUrl(d.url, tag + ':err')) as unknown)
    }
    attach(session.defaultSession as never, 'session:default')
    // Explicit attach to a partition by name (called post-launch from the test,
    // since cell sessions are created with timestamped partitions).
    g.__netAttach = (part: string): void => {
      try { attach(session.fromPartition(part) as never, 'session:' + part) } catch { /* ignore */ }
    }
    // Best-effort: hook session creation so partitions are monitored at birth too.
    try {
      const smod = session as unknown as { fromPartition: (p: string, o?: unknown) => unknown }
      const origFP = smod.fromPartition.bind(smod)
      Object.defineProperty(smod, 'fromPartition', {
        configurable: true, writable: true,
        value: (part: string, opts?: unknown): unknown => {
          const s = origFP(part, opts)
          try { attach(s as never, 'session:' + part) } catch { /* ignore */ }
          return s
        },
      })
    } catch { /* read-only — rely on __netAttach */ }
    // Node-level main-process networking (catches anything not on a Chromium session).
    try {
      const dns = require('dns') as { lookup: (...a: unknown[]) => unknown; promises?: { lookup: (...a: unknown[]) => unknown } }
      const wrap = (orig: (...a: unknown[]) => unknown) => function (this: unknown, hostname: unknown, ...rest: unknown[]) {
        rec(String(hostname), 'dns', 'node:dns.lookup', String(hostname))
        return orig.call(this, hostname, ...rest)
      }
      dns.lookup = wrap(dns.lookup) as never
      if (dns.promises?.lookup) dns.promises.lookup = wrap(dns.promises.lookup) as never
    } catch { /* ignore */ }
    try {
      const net = require('net') as { Socket: { prototype: { connect: (...a: unknown[]) => unknown } } }
      const orig = net.Socket.prototype.connect
      net.Socket.prototype.connect = function (this: unknown, ...args: unknown[]) {
        try {
          const o = args[0] as { host?: string; port?: number } | undefined
          if (o && typeof o === 'object' && o.host) rec(String(o.host), 'tcp', 'node:net.connect', `${o.host}:${o.port}`)
          else if (typeof args[1] === 'string') rec(String(args[1]), 'tcp', 'node:net.connect', `${args[1]}:${String(args[0])}`)
        } catch { /* ignore */ }
        return orig.apply(this, args as never)
      }
    } catch { /* ignore */ }
  })
}

export const readNetEvents = (app: ElectronApplication): Promise<NetEvent[]> =>
  app.evaluate(() => (globalThis as unknown as { __net?: { events: NetEvent[] } }).__net?.events ?? [])

/** Attach the webRequest recorder to specific cell partitions (post-launch). */
export const attachPartitions = (app: ElectronApplication, partitions: string[]): Promise<void> =>
  app.evaluate((_electron, parts) => {
    const fn = (globalThis as unknown as { __netAttach?: (p: string) => void }).__netAttach
    if (fn) for (const p of parts) fn(p)
  }, partitions)

// ── Classification ───────────────────────────────────────────────────────────
export const isLoopback = (host: string): boolean => {
  const h = host.replace(/:\d+$/, '').replace(/^\[|\]$/g, '').toLowerCase()
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h.endsWith('.localhost') || h.startsWith('127.')
}

// Known third-party call-home destinations (analytics / telemetry / crash / update).
const TRACKERS = [
  'google-analytics', 'googletagmanager', 'doubleclick', 'analytics', 'segment.io', 'segment.com',
  'mixpanel', 'amplitude', 'sentry.io', 'ingest.sentry', 'bugsnag', 'datadoghq', 'posthog',
  'plausible', 'fathom', 'umami', 'fullstory', 'hotjar', 'intercom', 'launchdarkly',
  'update.electronjs.org', 'github.com', 'githubusercontent', 'amazonaws', 'firebase', 'googleapis',
]
export const isKnownTracker = (host: string): boolean => {
  const h = host.toLowerCase()
  return TRACKERS.some((t) => h.includes(t))
}

// ── Static bundle scan (corroborates the dynamic monitor) ────────────────────
const URL_RE = /\bhttps?:\/\/([a-z0-9.-]+(?::\d+)?)/gi
// Literals that are config defaults / namespaces, not call-homes.
const BENIGN = ['ipapi.co', 'example.com', 'w3.org', 'localhost', '127.0.0.1']

export function scanBundleHosts(files: string[]): { host: string; benign: boolean; files: string[] }[] {
  const map = new Map<string, Set<string>>()
  for (const f of files) {
    if (!existsSync(f)) continue
    const text = readFileSync(f, 'utf-8')
    let m: RegExpExecArray | null
    while ((m = URL_RE.exec(text)) !== null) {
      const host = m[1].toLowerCase()
      if (!map.has(host)) map.set(host, new Set())
      map.get(host)!.add(path.basename(f))
    }
  }
  return [...map.entries()].map(([host, fs]) => ({
    host,
    benign: BENIGN.some((b) => host.includes(b)),
    files: [...fs],
  })).sort((a, b) => Number(a.benign) - Number(b.benign) || a.host.localeCompare(b.host))
}

// ── Findings collector → appends a PRIV block to the security-findings file ───
export type Severity = 'blocker' | 'high' | 'medium' | 'low' | 'none'
export interface Finding { title: string; severity: Severity; effort: 'S' | 'M' | 'L'; confidence: 'high' | 'medium' | 'low'; detail: string }
export interface MeasureRow { scenario: string; check: string; observed: string; verdict: 'PASS' | 'FAIL' | 'INFO' }

const ACC = path.resolve(process.cwd(), 'qa', '_priv-acc.jsonl')
const OUT = path.resolve(process.cwd(), 'qa', 'security-findings.md')
const START = '<!-- PRIV:START -->'
const END = '<!-- PRIV:END -->'

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })
export const pushHost = (host: string, count: number, schemes: string, vias: string, verdict: string): void =>
  appendAcc('host', { host, count, schemes, vias, verdict })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] =>
  existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

export function appendPrivBlock(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measures = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const hosts = rows.filter((r) => r.kind === 'host') as unknown as Array<{ host: string; count: number; schemes: string; vias: string; verdict: string }>
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => String(s).replace(/\|/g, '\\|')
  const sevRank: Record<Severity, number> = { blocker: 0, high: 1, medium: 2, low: 3, none: 4 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])
  const callHomes = hosts.filter((h) => h.verdict === 'UNEXPECTED').length

  let b = `${START}\n\n---\n\n## Outbound traffic / privacy\n\n`
  b += `Generated by \`tests/e2e/outbound-traffic.spec.ts\` (offline harness; measurement only, no\n`
  b += `app-code changes). The main process is instrumented to record EVERY outbound request —\n`
  b += `\`session.webRequest\` on the default session and on every cell partition (via a\n`
  b += `\`session.fromPartition\` hook), plus Node \`dns.lookup\`/\`net.connect\` — then a normal session\n`
  b += `(launch → verify → navigate) is driven. Expected destinations are loopback only (the\n`
  b += `configured proxy / content server / IP-echo stub, all on 127.0.0.1).\n\n`
  b += `**Verdict: ${callHomes === 0 ? '✅ no call-home — only configured (loopback) destinations contacted' : `🛑 ${callHomes} unexpected destination(s)`}.**\n\n`

  if (ordered.length === 0) {
    b += `### Findings\n\n_No analytics / telemetry / crash-reporting / update pings detected._\n\n`
  } else {
    b += `### Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) b += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    b += `\n`
  }

  b += `### Every outbound host observed (live session)\n\n| Host | Requests | Schemes | Via | Classification |\n|---|---|---|---|---|\n`
  for (const h of hosts) b += `| ${esc(h.host)} | ${h.count} | ${esc(h.schemes)} | ${esc(h.vias)} | ${h.verdict} |\n`
  b += `\n`

  b += `### Checks\n\n| Scenario | Check | Observed | Verdict |\n|---|---|---|---|\n`
  for (const m of measures) b += `| ${esc(m.scenario)} | ${esc(m.check)} | ${esc(m.observed)} | ${m.verdict} |\n`
  b += `\n`
  if (notes.length) {
    b += `### Notes\n\n`
    for (const n of notes) b += `- ${esc(n)}\n`
    b += `\n`
  }
  b += `### Method & caveat\n\n`
  b += `- Catches Chromium-layer requests (renderer navigations, \`session.fetch\` verification, favicons)\n`
  b += `  on the default + all cell sessions, and Node-layer main-process connects/DNS.\n`
  b += `- The monitor attaches just after boot, so a hypothetical ping fired *before* it (during early\n`
  b += `  \`app.whenReady\`) wouldn't be seen dynamically — the **static bundle scan** above/below covers\n`
  b += `  that gap by listing every external URL literal compiled into the main/preload bundles.\n`
  b += END + '\n'

  let md = existsSync(OUT) ? readFileSync(OUT, 'utf-8') : '# Panoptly — security findings\n'
  const s = md.indexOf(START)
  const e = md.indexOf(END)
  if (s !== -1 && e !== -1) md = md.slice(0, s) + md.slice(e + END.length)
  md = md.replace(/\s+$/, '') + '\n\n' + b
  writeFileSync(OUT, md, 'utf-8')
}
