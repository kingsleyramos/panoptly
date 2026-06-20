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
