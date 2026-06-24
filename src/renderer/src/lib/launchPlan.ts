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

export interface LaunchItem {
  slotIndex: number
  proxyLine: string
  url: string
}

/**
 * True when at least one line parses to a valid proxy. Drives the passive
 * "launched without a proxy" warning (#19) — a no-proxy launch sends every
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

/** How the Import sheet sizes the grid and handles cells over capacity. */
export interface ImportOptions {
  /** 'auto' grows the grid to fit the count; 'manual' uses rows×cols below. */
  mode: 'auto' | 'manual'
  rows: number
  cols: number
  /** 'park' launches only what fits; 'expand' grows the grid to fit all. */
  overflow: 'park' | 'expand'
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
