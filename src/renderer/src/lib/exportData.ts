/**
 * Data formatters for Panoptly results exports (the "Export Results…" modal).
 * All formatters accept the same row shape plus an optional column subset, so the
 * modal can let the user pick exactly which columns travel and in which format.
 * Omitting `columns` keeps every column (the historical behaviour).
 */

export interface ExportRow {
  slot:          number
  label:         string
  proxy:         string
  ip:            string
  geo:           string
  url:           string
  browserStatus: string
  proxyStatus:   string
}

/** Stable column order + the keys the modal toggles. */
export type ResultColumnKey = keyof ExportRow
export const ALL_RESULT_COLUMNS: ResultColumnKey[] = [
  'slot', 'label', 'proxy', 'ip', 'geo', 'url', 'browserStatus', 'proxyStatus',
]

/** File-header text per column (kept stable — these are the on-disk headers). */
const COLUMN_HEADER: Record<ResultColumnKey, string> = {
  slot:          'Slot',
  label:         'Label',
  proxy:         'Proxy',
  ip:            'IP',
  geo:           'Geo',
  url:           'URL',
  browserStatus: 'Browser Status',
  proxyStatus:   'Proxy Status',
}

export interface ResultColumnMeta {
  key: ResultColumnKey
  /** Human label shown in the modal (nicer than the file header). */
  label: string
  /** Tooltip explaining the column; omitted when self-explanatory. */
  tooltip?: string
}

/** UI metadata for the Export Results modal's column checkboxes (+ tooltips). */
export const RESULT_COLUMNS: ResultColumnMeta[] = [
  { key: 'slot', label: 'Slot' },
  { key: 'label', label: 'Label', tooltip: 'Your nickname for the cell / proxy, if you set one.' },
  { key: 'proxy', label: 'Proxy', tooltip: 'The proxy host:port (never the password).' },
  { key: 'ip', label: 'Exit IP', tooltip: 'The public IP address the proxy exits from.' },
  { key: 'geo', label: 'Location', tooltip: 'Country / city the exit IP geolocates to.' },
  { key: 'url', label: 'URL', tooltip: 'The page the cell is currently on.' },
  { key: 'browserStatus', label: 'Browser status', tooltip: 'live / loading / dead / crashed.' },
  { key: 'proxyStatus', label: 'Proxy status', tooltip: 'Proxy health: verified / auth failed / timed out / unreachable.' },
]

export type ResultFormat = 'csv' | 'tsv' | 'json'
export const RESULT_FORMATS: { id: ResultFormat; label: string; ext: ResultFormat }[] = [
  { id: 'csv', label: 'CSV (comma-separated)', ext: 'csv' },
  { id: 'tsv', label: 'TSV (tab-separated, for spreadsheets)', ext: 'tsv' },
  { id: 'json', label: 'JSON', ext: 'json' },
]

export interface ResultsExportSpec {
  columns: ResultColumnKey[]
  format: ResultFormat
  /** Only export cells that have launched (drop empty slots). */
  liveOnly: boolean
}

export const DEFAULT_RESULTS_SPEC: ResultsExportSpec = {
  columns: ALL_RESULT_COLUMNS,
  format: 'csv',
  liveOnly: false,
}

/** Wrap a value for safe inclusion in a CSV field */
function csvEscape(value: string): string {
  // RFC 4180: wrap in quotes if the value contains comma, quote, or newline
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export function toCSV(rows: ExportRow[], columns: ResultColumnKey[] = ALL_RESULT_COLUMNS): string {
  const header = columns.map((k) => csvEscape(COLUMN_HEADER[k])).join(',')
  const lines  = rows.map((r) =>
    columns.map((k) => csvEscape(String(r[k]))).join(',')
  )
  return [header, ...lines].join('\r\n')
}

export function toTSV(rows: ExportRow[], columns: ResultColumnKey[] = ALL_RESULT_COLUMNS): string {
  const header = columns.map((k) => COLUMN_HEADER[k]).join('\t')
  const lines  = rows.map((r) =>
    columns.map((k) => String(r[k]).replace(/\t/g, ' ')).join('\t')   // tabs in values would break TSV
  )
  return [header, ...lines].join('\n')
}

export function toJSON(rows: ExportRow[], columns: ResultColumnKey[] = ALL_RESULT_COLUMNS): string {
  const projected = rows.map((r) => {
    const o: Partial<ExportRow> = {}
    for (const k of columns) (o as Record<ResultColumnKey, unknown>)[k] = r[k]
    return o
  })
  return JSON.stringify(projected, null, 2)
}

/** Format rows per a spec (the Export Results modal's single output path). */
export function formatResults(rows: ExportRow[], spec: ResultsExportSpec): string {
  switch (spec.format) {
    case 'json':
      return toJSON(rows, spec.columns)
    case 'tsv':
      return toTSV(rows, spec.columns)
    default:
      return toCSV(rows, spec.columns)
  }
}

/** Build ExportRow[] from the allRows shape used in ConfigPanel */
export function buildExportRows(
  allRows: {
    i: number
    label: string
    rawProxy: string
    parsedProxy: { valid: boolean; host: string; port: number } | null
    verification: { ip: string; geo: string; dead: boolean } | undefined
    displayUrl: string
    browserStatusKey: string
    proxyStatusKey: string
  }[],
  liveOnly = false,
): ExportRow[] {
  return allRows
    .filter(r => !liveOnly || r.browserStatusKey !== 'empty')
    .map(r => ({
      // #12 — 1-based to match the table "#" column, cell aria-names, and mirror
      // tooltip (internal slotIndex stays 0-based; this is the display value).
      slot:          r.i + 1,
      label:         r.label || '',
      proxy:         r.parsedProxy?.valid
                       ? `${r.parsedProxy.host}:${r.parsedProxy.port}`
                       : r.rawProxy || '',
      ip:            r.verification && !r.verification.dead ? r.verification.ip  : '',
      geo:           r.verification && !r.verification.dead ? r.verification.geo : '',
      url:           r.displayUrl,
      browserStatus: r.browserStatusKey,
      proxyStatus:   r.proxyStatusKey,
    }))
}
