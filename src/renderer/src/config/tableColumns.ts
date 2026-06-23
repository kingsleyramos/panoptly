import type { TableColumnPrefs } from '../lib/uiState'

/**
 * Shared config-table column metadata. Lives here (not in ProxyTable) so the
 * View ▸ Table menu in the app shell and the table itself agree on the column
 * set, order, and which columns are hidden by default.
 */

export type SortCol = '#' | 'proxyStatus' | 'browserStatus' | 'url'
export type SortDir = 'asc' | 'desc'

export type ColId =
  | 'num'
  | 'proxy'
  | 'ip'
  | 'geo'
  | 'proxyStatus'
  | 'url'
  | 'browser'
  | 'ram'
  | 'cpu'
  | 'actions'

/** The "#" numbering column is pinned to this fixed pixel width (not resizable). */
export const NUM_WIDTH = 40

export interface ColumnDef {
  id: ColId
  label: string
  /** Default width as a relative weight (see ProxyTable: rendered as a share). */
  width: number
  optional: boolean
  sort?: SortCol
  /** Starts hidden — opt-in via the View ▸ Table menu (stat columns). */
  defaultHidden?: boolean
}

/**
 * Column order, default weight, hideability, sort key, and default visibility.
 * "#" stays pinned first and "Actions" last; the optional columns between them
 * are reorderable.
 */
export const TABLE_COLUMNS: ColumnDef[] = [
  { id: 'num', label: '#', width: NUM_WIDTH, optional: false, sort: '#' },
  { id: 'proxy', label: 'Proxy', width: 240, optional: true },
  { id: 'ip', label: 'Exit IP', width: 110, optional: true },
  { id: 'geo', label: 'Location', width: 130, optional: true },
  { id: 'proxyStatus', label: 'Proxy Status', width: 120, optional: true, sort: 'proxyStatus' },
  { id: 'url', label: 'URL', width: 300, optional: true, sort: 'url' },
  { id: 'browser', label: 'Browser', width: 88, optional: true, sort: 'browserStatus' },
  { id: 'ram', label: 'RAM', width: 84, optional: true, defaultHidden: true },
  { id: 'cpu', label: 'CPU', width: 76, optional: true, defaultHidden: true },
  { id: 'actions', label: 'Actions', width: 172, optional: false },
]

/** Reorderable middle group (# and Actions stay pinned). */
export const OPTIONAL_IDS: ColId[] = TABLE_COLUMNS.filter((c) => c.optional).map((c) => c.id)
export const DEFAULT_HIDDEN_IDS: ColId[] = TABLE_COLUMNS.filter((c) => c.defaultHidden).map((c) => c.id)

/** {id,label} for the optional columns — feeds the View ▸ Table toggle list. */
export const OPTIONAL_COLUMNS = TABLE_COLUMNS.filter((c) => c.optional).map((c) => ({
  id: c.id,
  label: c.label,
}))

/** The clean default: stats hidden, everything else shown, default order/widths. */
export function defaultTableColumnPrefs(): TableColumnPrefs {
  return { hidden: [...DEFAULT_HIDDEN_IDS], widths: {}, seededStats: true }
}

/**
 * One-time seed so default-hidden columns (stats) start off for new *and*
 * existing users, then never get force-hidden again.
 */
export function seedTableColumnPrefs(p: TableColumnPrefs): TableColumnPrefs {
  if (p.seededStats) return p
  return {
    ...p,
    hidden: [...new Set([...p.hidden, ...DEFAULT_HIDDEN_IDS])],
    seededStats: true,
  }
}
