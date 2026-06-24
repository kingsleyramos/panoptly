// Structured/faceted table filter (the view-bar "Filter ▾" popover). Distinct
// from the toolbar's free-text "Filter cells…" box: this is per-attribute.

export interface TableFilter {
  /** Browser statuses to include (empty = all). */
  status: string[]
  /** Substring match on geo / location. */
  geo: string
  /** Substring match on exit IP. */
  ip: string
  /** Substring match on the current URL / domain. */
  url: string
  /** Substring match on the proxy host:port. */
  proxyHost: string
}

export const EMPTY_FILTER: TableFilter = {
  status: [],
  geo: '',
  ip: '',
  url: '',
  proxyHost: '',
}

/** Number of active facets (for the trigger badge). */
export function filterCount(f: TableFilter): number {
  return (
    (f.status.length ? 1 : 0) +
    (f.geo.trim() ? 1 : 0) +
    (f.ip.trim() ? 1 : 0) +
    (f.url.trim() ? 1 : 0) +
    (f.proxyHost.trim() ? 1 : 0)
  )
}

export function isFilterActive(f: TableFilter): boolean {
  return filterCount(f) > 0
}
