/**
 * Data formatters for Panoptly result exports.
 * All formatters accept the same row shape so the caller just picks a format.
 */

interface ExportRow {
  slot:          number
  label:         string
  proxy:         string
  ip:            string
  geo:           string
  url:           string
  browserStatus: string
  proxyStatus:   string
}

/** Wrap a value for safe inclusion in a CSV field */
function csvEscape(value: string): string {
  // RFC 4180: wrap in quotes if the value contains comma, quote, or newline
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

const CSV_HEADERS = ['Slot', 'Label', 'Proxy', 'IP', 'Geo', 'URL', 'Browser Status', 'Proxy Status']

export function toCSV(rows: ExportRow[]): string {
  const header = CSV_HEADERS.map(csvEscape).join(',')
  const lines  = rows.map(r =>
    [r.slot, r.label, r.proxy, r.ip, r.geo, r.url, r.browserStatus, r.proxyStatus]
      .map(v => csvEscape(String(v)))
      .join(',')
  )
  return [header, ...lines].join('\r\n')
}

export function toTSV(rows: ExportRow[]): string {
  const header = CSV_HEADERS.join('\t')
  const lines  = rows.map(r =>
    [r.slot, r.label, r.proxy, r.ip, r.geo, r.url, r.browserStatus, r.proxyStatus]
      .map(v => String(v).replace(/\t/g, ' '))   // tabs in values would break TSV
      .join('\t')
  )
  return [header, ...lines].join('\n')
}

export function toJSON(rows: ExportRow[]): string {
  return JSON.stringify(rows, null, 2)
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
