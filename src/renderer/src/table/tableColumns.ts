import type { TableColumnPrefs } from '../lib/uiState'

/** Column definition for the proxy table. `pinned` columns lead/trail and are
 *  not reorderable or hideable via the Columns modal. */
export interface TableColDef {
  id: string
  label: string
  w?: number
  resizable?: boolean
  pinned?: boolean
  defaultHidden?: boolean
}

/** Ordered table columns: stable id + default width (px). `url` is the flexible
 *  column (no width) that absorbs slack. `pinned` marks the `#` anchor: it always
 *  leads, is sticky-left, and is NOT reorderable or hideable (kept out of the
 *  Columns modal). Every other column — Actions included — is reorderable and
 *  hideable. The Select-checkbox column is a separate, mode-driven sticky column
 *  (added only in Select mode), not listed here. */
export const TABLE_COL_DEFS: TableColDef[] = [
  { id: 'num', label: '#', w: 44, pinned: true },
  { id: 'status', label: 'Status', w: 82, resizable: true },
  { id: 'result', label: 'Result', w: 64, resizable: true },
  { id: 'label', label: 'Label', w: 110, resizable: true },
  { id: 'proxy', label: 'Proxy', w: 140, resizable: true },
  { id: 'type', label: 'Type', w: 60, resizable: true, defaultHidden: true },
  { id: 'ip', label: 'Exit IP', w: 106, resizable: true },
  { id: 'geo', label: 'Geo', w: 50, resizable: true },
  { id: 'city', label: 'City', w: 110, resizable: true, defaultHidden: true },
  { id: 'latency', label: 'Latency', w: 72, resizable: true },
  { id: 'pstatus', label: 'Proxy status', w: 92, resizable: true },
  { id: 'url', label: 'URL', w: 220, resizable: true },
  { id: 'ram', label: 'RAM', w: 74, resizable: true, defaultHidden: true },
  { id: 'cpu', label: 'CPU', w: 74, resizable: true, defaultHidden: true },
  { id: 'actions', label: 'Actions', w: 165 },
]

/**
 * One-time seed so default-hidden columns (stats) start off for new *and*
 * existing users, then never get force-hidden again.
 */
export function seedTableColumnPrefs(p: TableColumnPrefs): TableColumnPrefs {
  if (p.seededStats) return p
  const defaultHiddenIds = TABLE_COL_DEFS.filter((c) => c.defaultHidden).map((c) => c.id)
  return {
    ...p,
    hidden: [...new Set([...p.hidden, ...defaultHiddenIds])],
    seededStats: true,
  }
}
