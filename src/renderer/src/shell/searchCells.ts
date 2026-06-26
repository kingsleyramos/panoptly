import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  GridStatePayload,
} from '../../../shared/types'

type CellInfoT = GridStatePayload['cells'][number]

/** Which field a live-search query matched, surfaced as the result-row badge. */
export type SearchMatchField = 'label' | 'status' | 'geo' | 'ip' | 'proxy' | 'url' | 'title'

/**
 * A normalized, searchable view of one active cell — the data the toolbar's
 * live-search dropdown filters across (label / status / country-city / exit
 * IP / proxy host / URL / page title) and previews as result rows. Built from
 * the same "active cell" set the Table view shows so the `N of M` count stays
 * consistent.
 */
export interface SearchCellRow {
  slot: number
  live: boolean
  /** Raw status key for the STATUS_VAR dot colour ('live' | 'idle' | …). */
  statusKey: string
  /** Capitalized status for the secondary line ('Live', 'Loading', …). */
  statusLabel: string
  /** User-defined label, falling back to the zero-padded cell number ("01"). */
  label: string
  /** "DE Berlin" (country code + city) or the combined geo string. */
  geo: string
  ip: string
  proxyHost: string
  /** Full page URL (from navState). */
  url: string
  /** Page <title> (from navState). */
  pageTitle: string
}

function cap(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s
}

/**
 * Build the searchable rows for the toolbar live-search. Mirrors TableView's
 * "active cell" predicate (live, or has a status / proxy / URL) so the search
 * population matches the table exactly.
 */
export function buildSearchRows(
  cells: CellInfoT[],
  navStates: Map<number, CellNavStatePayload>,
  proxyVerified: Map<number, CellProxyVerifiedPayload>,
): SearchCellRow[] {
  const out: SearchCellRow[] = []
  for (const cell of cells) {
    const i = cell.slotIndex
    const nav = navStates.get(i)
    const url = nav?.url ?? ''
    const proxy = cell.proxy
    const hasProxy = !!proxy?.raw
    const status = cell.status
    const live = cell.state === 'live'
    const active =
      live ||
      cell.state === 'placeholder' ||
      (status != null && status !== 'idle') ||
      hasProxy ||
      !!url
    if (!active) continue
    const pv = proxyVerified.get(i)
    const alive = pv && !pv.dead
    const cc = alive ? (pv.countryCode ?? '') : ''
    const city = alive ? (pv.city ?? '') : ''
    const geo = cc || city ? [cc, city].filter(Boolean).join(' ') : alive ? (pv.geo ?? '') : ''
    out.push({
      slot: i,
      live,
      statusKey: status ?? 'idle',
      statusLabel: cap(status ?? 'idle'),
      label: cell.label?.trim() || String(i + 1).padStart(2, '0'),
      geo,
      ip: alive ? (pv.ip ?? '') : '',
      proxyHost: hasProxy ? `${proxy?.host ?? ''}${proxy?.port ? ':' + proxy.port : ''}` : '',
      url,
      pageTitle: nav?.pageTitle ?? '',
    })
  }
  return out
}

/**
 * The first field (in label → status → geo → ip → proxy → url → title priority)
 * whose value contains the query, or null when the row doesn't match.
 */
export function matchField(row: SearchCellRow, query: string): SearchMatchField | null {
  const q = query.trim().toLowerCase()
  if (!q) return null
  if (row.label.toLowerCase().includes(q)) return 'label'
  if (row.statusLabel.toLowerCase().includes(q)) return 'status'
  if (row.geo.toLowerCase().includes(q)) return 'geo'
  if (row.ip.toLowerCase().includes(q)) return 'ip'
  if (row.proxyHost.toLowerCase().includes(q)) return 'proxy'
  if (row.url.toLowerCase().includes(q)) return 'url'
  if (row.pageTitle.toLowerCase().includes(q)) return 'title'
  return null
}
