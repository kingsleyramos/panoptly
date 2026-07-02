import type { GridStatePayload, CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

export type CellInfoT = GridStatePayload['cells'][number]

/** A single table row — the flattened, display-ready projection of one cell that
 *  the TableView renders. Built by {@link buildTableRows}. */
export interface Row {
  /** Stable slot index — the cell's identity (nav/verify/data are keyed by it). */
  i: number
  /** 1-based display POSITION in the packed grid order (the spreadsheet-style row
   *  number). Unlike the slot index it has no gaps: closing a cell renumbers the
   *  rest, so position N is always the Nth cell. Drives the # column + the default
   *  label, never the data. */
  pos: number
  live: boolean
  /** Parked (suspended) cell — holds its slot, shown with a "parked" status and
   *  its last-known info (no live browser to edit / act on). */
  parked: boolean
  /** Parked cell's session partition — the row's Activate / Delete target. */
  partition?: string
  status: CellInfoT['status']
  statusLabel: string
  /** Main-frame HTTP status of the live page, or null (loading / not live). */
  httpStatus: number | null
  url: string
  host: string
  proxyText: string
  proxyType: string
  hasProxy: boolean
  muted: boolean
  ip: string
  /** True when this is a live no-proxy cell that hasn't been verified yet —
   *  callers render a "Verifying…" placeholder instead of a blank dash. */
  ipPending: boolean
  geo: string
  cc: string
  city: string
  latencyMs: number | null
  pstatus: 'verified' | 'leak' | 'down' | 'checking' | 'none' | 'unknown'
  label: string
  ram: number | null
  cpu: number | null
}

function host(url: string): string {
  try {
    return new URL(url).hostname || url
  } catch {
    return url
  }
}

/**
 * Project the cell list into table rows — the single place the table's per-column
 * values are derived. Pure over its inputs (memoise at the call site). Cells arrive
 * packed in display order, so the running `out.length + 1` is each row's `pos`.
 */
export function buildTableRows(
  cells: CellInfoT[],
  navStates: Map<number, CellNavStatePayload>,
  proxyVerified: Map<number, CellProxyVerifiedPayload>,
  cellStats: Map<number, { ramMb: number; cpuPercent: number }>,
): Row[] {
  const out: Row[] = []
  for (const cell of cells) {
    const i = cell.slotIndex
    const nav = navStates.get(i)
    // Live cells report their URL via nav-state; a parked/placeholder cell keeps
    // its last/configured URL on the grid-state cell itself.
    const url = nav?.url ?? cell.url ?? ''
    const proxy = cell.proxy
    const hasProxy = !!proxy?.raw
    const status = cell.status
    const live = cell.state === 'live'
    const parked = cell.state === 'parked'
    // Parked cells always list (with their last-known info); other states list
    // once they carry a browser / proxy / URL (an empty pad never lists).
    const active =
      live ||
      parked ||
      cell.state === 'placeholder' ||
      (status != null && status !== 'idle') ||
      hasProxy ||
      !!url
    if (!active) continue
    const pv = proxyVerified.get(i)
    // A proxied cell whose exit IP equals the real IP (direct === true) is leaking —
    // it must not read VERIFIED. Leak takes priority over the plain verified state.
    const pstatus: Row['pstatus'] = !hasProxy
      ? 'none'
      : pv?.dead
        ? 'down'
        : pv?.direct
          ? 'leak'
          : pv
            ? 'verified'
            : parked
              ? 'unknown'
              : 'checking'
    const stat = cellStats.get(i)
    out.push({
      i,
      // Position = rank in the packed display order; `cells` arrives packed
      // (gaps removed), so it's just the count of active rows so far + 1.
      pos: out.length + 1,
      live,
      parked,
      partition: cell.partition,
      status,
      // 'dead'/'error' both mean a failed navigation — label them "error"
      // (never "dead") to match the cell chrome.
      statusLabel: parked
        ? 'parked'
        : status === 'dead' || status === 'error'
          ? 'error'
          : (status ?? 'idle'),
      // Result = the REAL last-navigation outcome. A failed load must not show a
      // stale 200: use the load error when present — its code IS the HTTP status
      // for a 4xx/5xx (show it), but a net-level failure (negative Chromium code,
      // e.g. DNS) has no HTTP response, so show a dash. Otherwise the nav status.
      httpStatus: !live
        ? null
        : cell.loadError
          ? cell.loadError.code >= 100 && cell.loadError.code < 600
            ? cell.loadError.code
            : null
          : (nav?.httpStatus ?? null),
      url,
      host: url ? host(url) : '',
      // The redacted proxy line — `[scheme://][user@]host:port` (the password stays
      // in main). Using `raw` (not bare host:port) means the Proxy column shows the
      // username/scheme and an inline edit round-trips them; committing an unchanged
      // line re-attaches the password in main (session cache), so credentials aren't lost.
      proxyText: hasProxy ? (proxy?.raw || `${proxy?.host ?? ''}${proxy?.port ? ':' + proxy.port : ''}`) : '',
      proxyType: hasProxy ? (proxy?.scheme ?? 'http') : '—',
      hasProxy,
      muted: cell.muted ?? false,
      ip: pv && !pv.dead ? (pv.ip ?? '') : '',
      ipPending: !hasProxy && live && !pv?.ip,
      geo: pv && !pv.dead ? (pv.geo ?? '') : '',
      cc: pv && !pv.dead ? (pv.countryCode ?? '') : '',
      city: pv && !pv.dead ? (pv.city ?? '') : '',
      latencyMs: pv && !pv.dead && pv.latencyMs != null ? pv.latencyMs : null,
      pstatus,
      // Display name: the grid-state label (inline rename > proxy label, from main),
      // then the frozen default (position # at creation), so an unnamed cell still
      // shows its number in the Label column.
      label: cell.label ?? cell.defaultName ?? '',
      ram: stat ? stat.ramMb : null,
      cpu: stat ? stat.cpuPercent : null,
    })
  }
  return out
}
