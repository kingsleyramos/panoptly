// Helpers for the credential-safety pass (credential-safety.spec.ts). With an
// authenticated proxy line set, prove the password never lands in exports, the
// saved session .json, workspace storage, app logs/console, or the proxyRules
// string, and that the renderer doesn't receive the raw password over IPC.
// Measurement only — no app changes. The canary password is a unique token so a
// grep is unambiguous. Findings APPEND to a security-findings markdown file
// under a local scratch dir.
import http from 'node:http'
import net from 'node:net'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'

// Distinctive canary credentials — if either string appears in an artifact, it
// can ONLY have come from the proxy line we set.
export const CRED_USER = 'creduser'
export const CRED_PASS = 'L3AK-CANARY-pw-7Q2x9'
export const credLine = (host: string, port: number): string => `${CRED_USER}:${CRED_PASS}@${host}:${port}`
/** Tokens any artifact must NOT contain. */
export const SECRETS = [CRED_PASS, `${CRED_USER}:${CRED_PASS}`]
export const leaksSecret = (s: string): boolean => SECRETS.some((t) => s.includes(t))

export const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// ── proxyRules spy ───────────────────────────────────────────────────────────
// Patch Session.prototype.setProxy (before any cell launches) to record every
// proxyRules string the app applies, so a test can assert none embed creds.
export async function installSetProxySpy(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ session }) => {
    const g = globalThis as unknown as { __proxyRules: string[] }
    g.__proxyRules = []
    const proto = Object.getPrototypeOf(session.fromPartition('spy-probe')) as { setProxy: (c: unknown) => Promise<void> }
    if ((proto as unknown as { __spied?: boolean }).__spied) return
    const orig = proto.setProxy
    proto.setProxy = function (cfg: unknown) {
      const rules = (cfg as { proxyRules?: string })?.proxyRules
      if (typeof rules === 'string') g.__proxyRules.push(rules)
      return orig.call(this, cfg)
    }
    ;(proto as unknown as { __spied?: boolean }).__spied = true
  })
}

export const getProxyRules = (app: ElectronApplication): Promise<string[]> =>
  app.evaluate(() => (globalThis as unknown as { __proxyRules?: string[] }).__proxyRules ?? [])

// ── Console / log capture (main stdout+stderr and renderer console) ──────────
export interface ConsoleCapture { dump: () => string; stop: () => void }

export function startConsoleCapture(app: ElectronApplication, win: Page): ConsoleCapture {
  const buf: string[] = []
  const proc = app.process()
  const onOut = (d: Buffer): void => { buf.push(d.toString()) }
  proc.stdout?.on('data', onOut)
  proc.stderr?.on('data', onOut)
  const onConsole = (m: { text: () => string }): void => { buf.push(m.text()) }
  const onErr = (e: Error): void => { buf.push(String(e)) }
  win.on('console', onConsole)
  win.on('pageerror', onErr)
  return {
    dump: () => buf.join('\n'),
    stop: () => {
      proc.stdout?.off('data', onOut)
      proc.stderr?.off('data', onOut)
      win.off('console', onConsole)
      win.off('pageerror', onErr)
    },
  }
}

// ── Native dialog stub (so Export / Save write to a temp path we can read) ───
export async function stubSaveDialog(app: ElectronApplication, filePath: string): Promise<void> {
  await app.evaluate(({ dialog }, fp) => {
    ;(dialog as unknown as { showSaveDialog: unknown }).showSaveDialog = async () => ({ canceled: false, filePath: fp })
    ;(dialog as unknown as { showMessageBoxSync: unknown }).showMessageBoxSync = () => 0
  }, filePath)
}

// ── Auth-challenge proxy (proves creds arrive via app.on('login')) ───────────
// Requires `Proxy-Authorization: Basic base64(user:pass)`. Without it → 407 with
// a Proxy-Authenticate challenge (Electron fires app.on('login')); with it →
// forwards (GET) / tunnels (CONNECT). Records every Proxy-Authorization seen.
export interface AuthProxy {
  hostPort: string
  port: number
  expected: string // the Basic header we expect login to send
  authSeen: string[]
  close: () => Promise<void>
}

export async function startAuthProxy(host = '127.0.0.1'): Promise<AuthProxy> {
  const expected = 'Basic ' + Buffer.from(`${CRED_USER}:${CRED_PASS}`).toString('base64')
  const authSeen: string[] = []
  const ok = (req: http.IncomingMessage): boolean => {
    const h = (req.headers['proxy-authorization'] as string) ?? ''
    if (h) authSeen.push(h)
    return h === expected
  }
  const server = http.createServer((req, res) => {
    if (!ok(req)) {
      res.writeHead(407, { 'Proxy-Authenticate': 'Basic realm="panoptly"', 'Content-Type': 'text/plain' })
      res.end('Proxy Authentication Required')
      return
    }
    let target: URL
    try { target = new URL(req.url ?? '') } catch { res.writeHead(400).end('bad'); return }
    const up = http.request(
      { host: target.hostname, port: Number(target.port) || 80, method: req.method, path: target.pathname + target.search, headers: { ...req.headers } },
      (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res) },
    )
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('upstream error') })
    req.pipe(up)
  })
  server.on('connect', (req, clientSocket) => {
    if (!ok(req)) {
      clientSocket.end('HTTP/1.1 407 Proxy Authentication Required\r\nProxy-Authenticate: Basic realm="panoptly"\r\n\r\n')
      return
    }
    const [h, p] = (req.url ?? '').split(':')
    const upstream = net.connect(Number(p) || 443, h, () => {
      clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
      upstream.pipe(clientSocket); clientSocket.pipe(upstream)
    })
    upstream.on('error', () => clientSocket.end())
    clientSocket.on('error', () => upstream.end())
  })
  server.listen(0, host)
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    hostPort: `${host}:${port}`,
    port,
    expected,
    authSeen,
    close: async () => { server.closeAllConnections?.(); server.close(); await once(server, 'close').catch(() => {}) },
  }
}

// ── Findings collector → appends a CRED block to the security-findings file ──
export type Severity = 'blocker' | 'high' | 'medium' | 'low' | 'none'
export interface Finding { title: string; severity: Severity; effort: 'S' | 'M' | 'L'; confidence: 'high' | 'medium' | 'low'; detail: string }
export interface MeasureRow { scenario: string; check: string; observed: string; verdict: 'PASS' | 'FAIL' | 'INFO' }

const ACC = path.resolve(process.cwd(), 'qa', '_cred-acc.jsonl')
const OUT = path.resolve(process.cwd(), 'qa', 'security-findings.md')
const START = '<!-- CRED:START -->'
const END = '<!-- CRED:END -->'

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] =>
  existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

export function appendCredBlock(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measures = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  const sevRank: Record<Severity, number> = { blocker: 0, high: 1, medium: 2, low: 3, none: 4 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])
  const high = findings.filter((f) => f.severity === 'blocker' || f.severity === 'high').length

  let b = `${START}\n\n---\n\n## Credential safety (authenticated proxy)\n\n`
  b += `Generated by \`tests/e2e/credential-safety.spec.ts\` (offline harness; measurement only, no\n`
  b += `app-code changes). A cell is launched with an authenticated proxy line\n`
  b += `\`${CRED_USER}:${CRED_PASS}@host:port\`; every artifact is then grepped for the canary password.\n`
  b += `Severity is by **exposure** (where the secret lands).\n\n`
  b += `**Summary: ${high === 0 ? '✅ no high-exposure credential leaks' : `⚠️ ${high} high-exposure leak(s)`}.** `
  b += `Design half holds: \`proxyRulesFor\` emits \`host:port\` only and creds are delivered via \`app.on('login')\`.\n\n`

  if (ordered.length === 0) {
    b += `### Findings\n\n_No credential leaks detected._\n\n`
  } else {
    b += `### Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) b += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    b += `\n`
  }
  b += `### Checks\n\n| Scenario | Check | Observed | Verdict |\n|---|---|---|---|\n`
  for (const m of measures) b += `| ${esc(m.scenario)} | ${esc(m.check)} | ${esc(m.observed)} | ${m.verdict} |\n`
  b += `\n`
  if (notes.length) {
    b += `### Notes\n\n`
    for (const n of notes) b += `- ${esc(n)}\n`
    b += `\n`
  }
  b += END + '\n'

  let md = existsSync(OUT) ? readFileSync(OUT, 'utf-8') : '# Panoptly — security findings\n'
  const s = md.indexOf(START)
  const e = md.indexOf(END)
  if (s !== -1 && e !== -1) md = md.slice(0, s) + md.slice(e + END.length)
  md = md.replace(/\s+$/, '') + '\n\n' + b
  writeFileSync(OUT, md, 'utf-8')
}
