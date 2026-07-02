/**
 * Pure launch-planning logic for the URL-first launch model.
 *
 * The launch bar collects one-or-many URLs and an optional list of proxies; this
 * pairs them into per-cell launch items. A single URL or single proxy is
 * broadcast to every cell; lists pair positionally by index. This is what makes
 * "same site across different proxies" (one URL + a proxy list) and "a wall of
 * sites" (a URL list, no proxy) both first-class one-action launches.
 */

import { parseProxyLine } from '../../../shared/proxyParser'
import type { ProxyTestResult } from '../../../shared/types'

export interface LaunchItem {
  slotIndex: number
  proxyLine: string
  url: string
}

/**
 * True when at least one line parses to a valid proxy. Drives the passive
 * "launched without a proxy" warning — a no-proxy launch sends every
 * cell out on the user's real IP.
 */
export function hasUsableProxy(proxyLines: string[]): boolean {
  return proxyLines.some((l) => l.trim() !== '' && parseProxyLine(l).valid)
}

/** Trim, drop blanks, and default to https:// when no scheme is present. */
export function normalizeUrl(raw: string): string {
  const u = raw.trim()
  if (!u) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(u) || u.startsWith('about:')) return u
  return `https://${u}`
}

/** Split a textarea blob into a trimmed, non-empty list (one entry per line). */
export function parseLines(text: string): string[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean)
}

/**
 * "Apply the first line to all rows" — the Launch-sheet broadcast (LAUNCH-01).
 * Repeats a column's first line `rows` times so it pairs with every other cell
 * (e.g. one URL across 20 pasted proxies). Returns the column value unchanged
 * when there's no first line or fewer than two rows to fill, so a no-op click
 * can't wipe the column. Pure so the button's exact effect is unit-tested.
 */
export function broadcastFirstLine(value: string, rows: number): string {
  const first = value.split('\n')[0] ?? ''
  if (first.trim() === '' || rows < 2) return value
  return Array.from({ length: rows }, () => first).join('\n')
}

/**
 * Pair URLs + proxies by index. Single url/proxy broadcasts to all; lists pair
 * positionally. Cells with neither url nor proxy are skipped; a proxied cell
 * with no url opens about:blank.
 */
export function buildLaunchPlan(rawUrls: string[], rawProxies: string[]): LaunchItem[] {
  const urls = rawUrls.map(normalizeUrl).filter(Boolean)
  const proxies = rawProxies.map((p) => p.trim()).filter(Boolean)
  const n = Math.max(urls.length, proxies.length)
  const items: LaunchItem[] = []
  for (let i = 0; i < n; i++) {
    const url = urls.length === 0 ? '' : urls.length === 1 ? urls[0] : (urls[i] ?? '')
    const proxyLine = proxies.length === 0 ? '' : proxies.length === 1 ? proxies[0] : (proxies[i] ?? '')
    if (!url && !proxyLine) continue
    items.push({ slotIndex: i, proxyLine, url: url || 'about:blank' })
  }
  return items
}

/** Choose a near-square grid that fits n cells (landscape-biased, clamped 20×30 → 600). */
export function gridForCount(n: number): { rows: number; cols: number } {
  const count = Math.max(1, Math.min(n, 600))
  const cols = Math.min(30, Math.ceil(Math.sqrt(count)))
  const rows = Math.min(20, Math.ceil(count / cols))
  return { rows, cols }
}

/**
 * One parsed line of the Import sheet ("Launch from list"). Each line pairs a
 * URL with an optional proxy and an optional label, whitespace-separated:
 *
 *   https://site.com  socks5://user:pass@host:port  persona-ny-01
 *
 * `proxyLine` is the second token only when it parses as a valid proxy; anything
 * after the URL that isn't a proxy is treated as the label (so `url label` still
 * works). `type`/`host` are derived for the preview table; `label` is shown but
 * not yet assignable to the launched cell (no per-cell nickname IPC yet — the
 * nick defaults to the hostname).
 */
export interface ImportRow {
  /** Normalized launch URL (https:// prepended when no scheme). */
  url: string
  /** URL without its scheme, for the preview's URL column. */
  display: string
  /** Raw proxy line ('' when the line has no proxy). */
  proxyLine: string
  /** Proxy scheme for the TYPE badge ('SOCKS5' | 'HTTP' | …; '' when no proxy). */
  type: string
  /** Proxy host for the PROXY column ('' when no proxy). */
  host: string
  /** Optional per-cell label / nickname ('' when absent). */
  label: string
}

/** How the Import sheet sets the per-screen grid window. C×R is no longer a
 *  capacity, so there is no grow-to-fit or over-capacity policy: every parsed
 *  cell launches and they spread across pages / a longer scroll. */
export interface ImportOptions {
  /** 'manual' sets the window to rows×cols; 'auto' keeps the current window. */
  mode: 'auto' | 'manual'
  rows: number
  cols: number
}

/** One line of the three Import columns, PAIRED BY LINE INDEX so the editor can
 *  map line i → grid cell i (edit-in-place). Interior blanks are kept (they hold
 *  position); trailing all-blank lines are trimmed. */
export interface ImportEditLine {
  label: string
  proxyLine: string
  url: string
}
export function alignEditLines(labelsText: string, proxiesText: string, urlsText: string): ImportEditLine[] {
  const L = labelsText.split('\n')
  const P = proxiesText.split('\n')
  const U = urlsText.split('\n')
  const n = Math.max(L.length, P.length, U.length)
  const out: ImportEditLine[] = []
  for (let i = 0; i < n; i++)
    out.push({ label: (L[i] ?? '').trim(), proxyLine: (P[i] ?? '').trim(), url: (U[i] ?? '').trim() })
  while (out.length && !out[out.length - 1].label && !out[out.length - 1].proxyLine && !out[out.length - 1].url) out.pop()
  return out
}

// ── Cells sheet → grid reconciliation (edit-in-place + append) ────────────────

/** A snapshot of one existing grid cell, in display order, for the planner. */
export interface GridCellSnapshot {
  slotIndex: number
  /** Current label ('' if none). */
  label: string
  /** Current (redacted) proxy line ('' if direct). */
  proxyRaw: string
  /** Current URL ('' if none). */
  url: string
  /** Whether the cell is launched (live) vs a not-yet-launched cell. */
  isLive: boolean
}

/** One action the Cells sheet's Apply should dispatch. Pure data so the planner
 *  can be unit-tested without touching IPC. */
export type GridEditAction =
  | { kind: 'rename'; slotIndex: number; label: string }
  | { kind: 'navigate'; slotIndex: number; url: string }
  | { kind: 'relaunch'; slotIndex: number; proxyLine: string; url: string }
  | { kind: 'append-launch'; slotIndex: number; proxyLine: string; url: string; label: string }
  | { kind: 'append-placeholder'; slotIndex: number; proxyLine: string; label: string }

/**
 * Reconcile the sheet's line-aligned input against the current grid. Line i edits
 * cell i IN PLACE, only the fields that changed (a proxy change relaunches — the
 * proxy binds at launch; a URL-only change navigates a live cell or launches a
 * not-yet-launched one; a label change renames). Extra lines APPEND. A blank/
 * removed line never closes a cell. An untouched (redacted) proxy is left alone,
 * so its credentials survive. Returns the ordered actions; the caller dispatches.
 */
export function planGridEdits(lines: ImportEditLine[], cells: GridCellSnapshot[]): GridEditAction[] {
  const actions: GridEditAction[] = []
  let appendSlot = cells.length ? Math.max(...cells.map((c) => c.slotIndex)) + 1 : 0
  lines.forEach((ln, i) => {
    const blank = !ln.label && !ln.proxyLine && !ln.url
    const url = ln.url ? normalizeUrl(ln.url) : ''
    if (i < cells.length) {
      if (blank) return // never delete — a blank line leaves the cell as-is
      const cell = cells[i]
      const slot = cell.slotIndex
      if (ln.proxyLine.trim() !== cell.proxyRaw.trim()) {
        // Proxy changed → relaunch (the proxy is bound at launch time).
        actions.push({ kind: 'relaunch', slotIndex: slot, proxyLine: ln.proxyLine, url: url || cell.url || 'about:blank' })
      } else if (url && url !== cell.url) {
        actions.push(
          cell.isLive
            ? { kind: 'navigate', slotIndex: slot, url }
            : { kind: 'relaunch', slotIndex: slot, proxyLine: ln.proxyLine, url }, // not-yet-launched + URL → launch
        )
      }
      if (ln.label !== cell.label) actions.push({ kind: 'rename', slotIndex: slot, label: ln.label })
    } else {
      // Append. A blank line is still an active cell (default label, no URL).
      if (url) actions.push({ kind: 'append-launch', slotIndex: appendSlot, proxyLine: ln.proxyLine, url, label: ln.label })
      else actions.push({ kind: 'append-placeholder', slotIndex: appendSlot, proxyLine: ln.proxyLine, label: ln.label || `Cell ${i + 1}` })
      appendSlot++
    }
  })
  return actions
}

// ── v2 Import sheet: three-column paste model (Labels · Proxies · URLs) ───────

/** Latency at/above which a verified proxy is flagged "slow" rather than "live". */
export const SLOW_PROXY_MS = 500

/**
 * One preview row's status. Parse-time: ready / invalid / no-url.
 * Probe-time (after Verify proxies): live / slow / unreachable / timed-out / auth.
 */
export type ImportStatus =
  | 'ready'
  | 'invalid'
  | 'no-url'
  | 'live'
  | 'slow'
  | 'unreachable'
  | 'timed-out'
  | 'auth'

/** One parsed cell of the v2 Import sheet, index-aligned across the three columns. */
export interface ImportCell {
  index: number
  label: string
  /** Resolved proxy line for launch ('' = direct / no proxy). */
  proxyLine: string
  /** Resolved, normalized URL ('' = none). */
  url: string
  /** URL without its scheme, for the preview's URL column. */
  display: string
  /** Proxy scheme badge ('SOCKS5' | 'HTTP' | …; '' when direct). */
  type: string
  /** host:port for the PROXY column (the raw text when the proxy is invalid). */
  host: string
  status: ImportStatus
  /** 2-letter country code, resolved by Verify proxies ('' before / on failure). */
  cc: string
  /** Verified round-trip latency (ms), or null. */
  latencyMs: number | null
}

/** Trim each line; drop only trailing blank lines (interior blanks stay as gaps). */
function splitColumn(text: string): string[] {
  const lines = text.split('\n').map((l) => l.trim())
  while (lines.length && lines[lines.length - 1] === '') lines.pop()
  return lines
}

/**
 * Parse the three paste columns into index-aligned cells. Each column is STRICT
 * by line — line N of Labels / Proxies / URLs all belong to row N; nothing is
 * broadcast (want the same URL/proxy on many rows → copy it down the lines). An
 * INTERIOR blank line stays as a row — an ACTIVE cell with a default label and
 * no proxy/URL (positions are NOT shifted up). Only TRAILING all-blank lines are
 * dropped (those map to the empty pads, which only ever trail). The row count is
 * whichever column has content going furthest down. A row with no URL is kept as
 * a `no-url` cell (an active cell, not yet launched; it doesn't block Launch).
 */
export function buildImportCells(labelsText: string, proxiesText: string, urlsText: string): ImportCell[] {
  const labels = splitColumn(labelsText)
  const proxies = splitColumn(proxiesText)
  const urls = splitColumn(urlsText)
  let lineCount = Math.max(labels.length, proxies.length, urls.length)
  // Drop only TRAILING all-blank lines; interior blanks stay as real rows.
  while (lineCount > 0 && !labels[lineCount - 1] && !proxies[lineCount - 1] && !urls[lineCount - 1]) lineCount--

  const cells: ImportCell[] = []
  for (let i = 0; i < lineCount; i++) {
    const rawLabel = labels[i] ?? ''
    const rawProxy = proxies[i] ?? ''
    const rawUrl = urls[i] ?? ''
    // A blank line still makes an ACTIVE cell with a default label and no
    // URL/proxy (an EMPTY cell is just a trailing pad — it can't be named, and
    // never sits between active cells). Keeps row N ↔ line N (no shifting up).
    const label = rawLabel || `Cell ${i + 1}`
    const url = normalizeUrl(rawUrl)

    const pc = rawProxy ? parseProxyLine(rawProxy) : null
    const validProxy = !!(pc && pc.valid)
    // Testing the same page across many cells is the whole point, so identical
    // proxy+URL rows are NOT flagged — duplicates are expected, not a problem.
    let status: ImportStatus = 'ready'
    if (rawProxy && !validProxy) status = 'invalid'
    else if (!url) status = 'no-url'

    cells.push({
      index: i + 1,
      label,
      // Pass the raw proxy line even when it won't parse: main fails such a cell
      // CLOSED (pinned to a dead loopback), never direct. Only a truly empty line
      // is direct.
      proxyLine: rawProxy,
      url,
      display: url.replace(/^https?:\/\//i, ''),
      type: validProxy ? (pc!.scheme ?? 'http').toUpperCase() : '',
      host: validProxy ? `${pc!.host}${pc!.port ? ':' + pc!.port : ''}` : rawProxy,
      status,
      cc: '',
      latencyMs: null,
    })
  }
  return cells
}

/** Fold Verify-proxies probe results back onto the parsed cells (by proxy line). */
export function applyProbeResults(cells: ImportCell[], results: ProxyTestResult[]): ImportCell[] {
  const byLine = new Map<string, ProxyTestResult>()
  for (const r of results) byLine.set(r.line, r)
  return cells.map((c) => {
    if (!c.proxyLine || c.status === 'invalid' || c.status === 'no-url') return c
    const r = byLine.get(c.proxyLine)
    if (!r) return c
    if (r.ok) {
      const lat = r.latencyMs ?? 0
      return { ...c, status: lat >= SLOW_PROXY_MS ? 'slow' : 'live', cc: r.countryCode ?? '', latencyMs: r.latencyMs ?? null }
    }
    const status: ImportStatus = r.error === 'auth' ? 'auth' : r.error === 'timeout' ? 'timed-out' : 'unreachable'
    return { ...c, status, cc: '', latencyMs: r.latencyMs ?? null }
  })
}

/**
 * Cells that launch. Excludes only `no-url` (the pairing error that blocks Launch
 * entirely). An `invalid`-proxy row still launches: main fails it closed (pinned
 * to a dead loopback), so it appears as a dead cell the user can fix — never a
 * real-IP leak.
 */
export function launchableCells(cells: ImportCell[]): ImportCell[] {
  return cells.filter((c) => c.status !== 'no-url')
}

/** True when any proxy row lacks a URL — the design blocks Launch on this. */
export function hasPairingError(cells: ImportCell[]): boolean {
  return cells.some((c) => c.status === 'no-url')
}

/**
 * Parse the Import textarea into one ImportRow per non-empty line. Tokens are
 * whitespace-separated: URL first, then an optional proxy (when it parses), then
 * an optional label. Lines with no usable URL are dropped.
 */
export function parseImportLines(text: string): ImportRow[] {
  const out: ImportRow[] = []
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const tokens = line.split(/\s+/)
    const url = normalizeUrl(tokens[0])
    if (!url) continue

    let proxyLine = ''
    let label = ''
    const rest = tokens.slice(1)
    if (rest.length > 0) {
      const first = parseProxyLine(rest[0])
      if (first.valid) {
        proxyLine = rest[0]
        label = rest.slice(1).join(' ')
      } else {
        label = rest.join(' ')
      }
    }

    const pc = proxyLine ? parseProxyLine(proxyLine) : null
    out.push({
      url,
      display: url.replace(/^https?:\/\//i, ''),
      proxyLine,
      type: pc && pc.valid ? (pc.scheme ?? 'http').toUpperCase() : '',
      host: pc && pc.valid ? pc.host : '',
      label,
    })
  }
  return out
}

/**
 * The grid the Import sheet will produce, given the parsed count, the current
 * grid, and the sheet's grid-mode. 'auto' is grow-only (keeps the current grid
 * when it already fits, else a near-square fit) — matching how the launch path
 * actually sizes the grid. 'manual' is exactly rows×cols.
 */
export function importGrid(
  count: number,
  current: { rows: number; cols: number },
  mode: 'auto' | 'manual',
  manual: { rows: number; cols: number },
): { rows: number; cols: number } {
  if (mode === 'manual') return { rows: manual.rows, cols: manual.cols }
  const currentCap = current.rows * current.cols
  return count <= currentCap ? { rows: current.rows, cols: current.cols } : gridForCount(count)
}
