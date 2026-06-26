// Helpers for the session-isolation pass (session-isolation.spec.ts). The core
// promise under test: each cell is a WebContentsView on its own
// session.fromPartition(`cell-<slot>-<Date.now()>`) (a non-"persist:" =
// in-memory session), so cookies / localStorage / cache are per-cell and never
// shared. Measurement only — drives `window.panoptly.*` IPC, reads cell state
// over CDP and the Electron session layer via electronApp.evaluate. No app
// changes. Fully offline. Output: a security-findings markdown file under a
// local scratch dir.
import http from 'node:http'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { appendFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import type { ElectronApplication, Page } from '@playwright/test'

// ── Isolation content server ─────────────────────────────────────────────────
// /page       — a real HTML document (so a cell has a cookie/localStorage origin)
// /setcookie  — sets an HTTP (server-side) cookie via Set-Cookie on the caller's jar
// /counter    — a strongly-cacheable body `hit-<n>` where n increments ONLY on a
//               real server hit; lets a test prove one cell's HTTP cache isn't
//               reused by another (shared cache ⇒ no new hit; isolated ⇒ new hit).

export interface IsolationServer {
  url: string
  port: number
  /** Total real /counter hits (cache misses) seen by the server. */
  counterHits: () => number
  /** Every request the server saw (url + Cookie header) — proves which jar sent what. */
  requests: () => Array<{ url: string; cookie: string }>
  reset: () => void
  close: () => Promise<void>
}

export async function startIsolationServer(): Promise<IsolationServer> {
  let counter = 0
  const reqs: Array<{ url: string; cookie: string }> = []
  const html =
    `<!doctype html><html><head><meta charset=utf-8><title>iso</title></head>` +
    `<body style="margin:0;font-family:sans-serif"><h1 id=ok>iso</h1></body></html>`

  const server = http.createServer((req, res) => {
    const url = req.url ?? '/'
    reqs.push({ url, cookie: (req.headers.cookie as string) ?? '' })
    const u = new URL(url, 'http://x')
    if (u.pathname === '/setcookie') {
      const n = u.searchParams.get('n') ?? 'c'
      const v = u.searchParams.get('v') ?? '1'
      res.writeHead(200, { 'Set-Cookie': `${n}=${v}; Path=/; SameSite=Lax`, 'Content-Type': 'text/plain' })
      res.end('set')
      return
    }
    if (u.pathname === '/counter') {
      counter++
      // Strongly cacheable, and NO validators (ETag/Last-Modified) so a fresh
      // hit is served from cache without revalidating (no 304 round-trip).
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Cache-Control': 'max-age=3600' })
      res.end(`hit-${counter}`)
      return
    }
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end(html)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}/`,
    port,
    counterHits: () => counter,
    requests: () => reqs,
    reset: () => { counter = 0; reqs.length = 0 },
    close: async () => {
      server.closeAllConnections?.()
      server.close()
      await once(server, 'close').catch(() => {})
    },
  }
}

export const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

// ── State readers (over CDP cell pages + the Electron session layer) ──────────

/** Read cookie + localStorage + sessionStorage as seen inside a cell's page. */
export const readCellState = (page: Page): Promise<{ cookie: string; ls: string | null; ss: string | null }> =>
  page.evaluate(() => ({
    cookie: document.cookie,
    ls: localStorage.getItem('isoKey'),
    ss: sessionStorage.getItem('isoKey'),
  }))

/** Write a JS cookie + localStorage + sessionStorage inside a cell's page. */
export const writeCellState = (page: Page, tag: string): Promise<void> =>
  page.evaluate((t) => {
    document.cookie = `isoCookie=${t}; path=/`
    localStorage.setItem('isoKey', `ls-${t}`)
    sessionStorage.setItem('isoKey', `ss-${t}`)
  }, tag)

/** The live partition name for a slot (from a workspace snapshot). */
export const cellPartition = (w: Page, slot: number): Promise<string | null> =>
  w.evaluate(async (i) => {
    const f = await window.panoptly.session.snapshot()
    return f.cells.find((c) => c.slotIndex === i && c.state === 'live')?.partition ?? null
  }, slot)

/** Cookies in a partition's jar, read from the Electron session layer (stronger
 *  than document.cookie: also sees HttpOnly / server-set cookies). */
export const partitionCookies = (app: ElectronApplication, partition: string): Promise<Array<{ name: string; value: string }>> =>
  app.evaluate(
    ({ session }, p) => session.fromPartition(p).cookies.get({}).then((cs) => cs.map((c) => ({ name: c.name, value: c.value }))),
    partition,
  )

/** fetch a URL from inside a cell page with an explicit cache mode; returns the body. */
export const fetchInCell = (page: Page, url: string, cache: RequestCache = 'default'): Promise<string> =>
  page.evaluate(async ([u, c]) => {
    const r = await fetch(u, { cache: c as RequestCache })
    return r.text()
  }, [url, cache] as const)

// ── Findings collector → security-findings markdown file (local scratch dir) ──
// Results persist to JSONL so they survive Playwright's worker-restart-on-failure
// (an isolation leak fails a test, and that failure IS the finding).

export type Severity = 'blocker' | 'high' | 'medium' | 'low' | 'none'
export interface Finding {
  title: string
  severity: Severity
  effort: 'S' | 'M' | 'L'
  confidence: 'high' | 'medium' | 'low'
  detail: string
}
export interface MeasureRow {
  scenario: string
  check: string
  observed: string
  verdict: 'PASS' | 'FAIL' | 'INFO'
}

const ACC = path.resolve(process.cwd(), 'qa', '_isol-acc.jsonl')
const OUT = path.resolve(process.cwd(), 'qa', 'security-findings.md')

export const resetAcc = (): void => writeFileSync(ACC, '', 'utf-8')
const appendAcc = (kind: string, obj: Record<string, unknown>): void =>
  appendFileSync(ACC, JSON.stringify({ kind, ...obj }) + '\n', 'utf-8')
export const pushMeasure = (row: MeasureRow): void => appendAcc('measure', row as unknown as Record<string, unknown>)
export const pushFinding = (f: Finding): void => appendAcc('finding', f as unknown as Record<string, unknown>)
export const pushNote = (text: string): void => appendAcc('note', { text })

interface AccRow { kind: string; [k: string]: unknown }
const readAcc = (): AccRow[] =>
  existsSync(ACC) ? readFileSync(ACC, 'utf-8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as AccRow) : []

export function writeSecurityFindings(): void {
  const rows = readAcc()
  if (rows.length === 0) return
  const findings = rows.filter((r) => r.kind === 'finding') as unknown as Finding[]
  const measures = rows.filter((r) => r.kind === 'measure') as unknown as MeasureRow[]
  const notes = (rows.filter((r) => r.kind === 'note') as Array<{ text: string }>).map((r) => r.text)
  const esc = (s: string): string => s.replace(/\|/g, '\\|')
  const sevRank: Record<Severity, number> = { blocker: 0, high: 1, medium: 2, low: 3, none: 4 }
  const ordered = [...findings].sort((a, b) => sevRank[a.severity] - sevRank[b.severity])
  const blockers = findings.filter((f) => f.severity === 'blocker').length
  const fails = measures.filter((m) => m.verdict === 'FAIL').length

  let md = `# Panoptly — session-isolation security pass\n\n`
  md += `Generated by \`tests/e2e/session-isolation.spec.ts\` (offline E2E harness; measurement only,\n`
  md += `no app-code changes). Verifies the core promise: **per-cell isolated cookies / localStorage /\n`
  md += `cache**. Each cell is a \`WebContentsView\` on its own \`session.fromPartition('cell-<slot>-<ts>')\`\n`
  md += `(a non-\`persist:\` ⇒ in-memory session). State is set/read inside cells over CDP and\n`
  md += `cross-checked at the Electron session layer via \`electronApp.evaluate()\`.\n\n`
  md += `**Verdict: ${blockers === 0 ? '✅ isolation holds' : `🛑 ${blockers} BLOCKER(s)`}** — ${fails} failed check(s).\n`
  md += `Any cross-cell leak is a blocker (the product's central guarantee).\n\n`

  if (ordered.length === 0) {
    md += `## Findings\n\n_No isolation leaks detected — cookies, localStorage and cache are per-cell._\n\n`
  } else {
    md += `## Findings\n\n| Severity | Effort | Confidence | Finding | Detail |\n|---|---|---|---|---|\n`
    for (const f of ordered) md += `| ${f.severity} | ${f.effort} | ${f.confidence} | ${esc(f.title)} | ${esc(f.detail)} |\n`
    md += `\n`
  }

  md += `## Checks\n\n| Scenario | Check | Observed | Verdict |\n|---|---|---|---|\n`
  for (const m of measures) md += `| ${esc(m.scenario)} | ${esc(m.check)} | ${esc(m.observed)} | ${m.verdict} |\n`
  md += `\n`
  if (notes.length) {
    md += `## Notes\n\n`
    for (const n of notes) md += `- ${esc(n)}\n`
    md += `\n`
  }
  md += `### Method\n\n`
  md += `- **Isolation key:** cells get distinct partitions by slot **and** launch timestamp; partitions\n`
  md += `  are NOT keyed on proxy, so two cells on the same proxy still have separate jars.\n`
  md += `- **Cache:** a cell fetches a strongly-cacheable \`/counter\` (body \`hit-N\`, N increments only on a\n`
  md += `  real server hit) with \`cache:'force-cache'\`; a second cell fetching the same URL getting a\n`
  md += `  *new* N (and the server seeing a new hit) proves the HTTP cache is not shared.\n`
  md += `- **Cookies** are checked both inside the page (\`document.cookie\`) and at the session layer\n`
  md += `  (\`session.fromPartition(p).cookies.get\`, which also sees HttpOnly / server Set-Cookie).\n`

  // This writer overwrites the file, but other security passes APPEND
  // marker-delimited blocks (e.g. <!-- CRED:... -->, <!-- PRIV:... -->) after the
  // isolation body. Preserve everything from the first such HTML-comment marker
  // onward so all passes are order-independent.
  if (existsSync(OUT)) {
    const prev = readFileSync(OUT, 'utf-8')
    const m = prev.indexOf('<!--')
    if (m !== -1) md = md.replace(/\s+$/, '') + '\n\n' + prev.slice(m).replace(/\s+$/, '') + '\n'
  }

  writeFileSync(OUT, md, 'utf-8')
}
