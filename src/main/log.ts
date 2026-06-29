/**
 * Redaction-aware leveled logger for the main process.
 *
 * The codebase intentionally has 0 `console.*` calls to prevent credentials from
 * appearing in any log surface. This module fills the vacuum: a structured logger
 * whose sanitise pass enforces a key denylist (`password`, `raw`) before any data
 * leaves, so high-cardinality fields (err, slot, ip) can be captured safely.
 *
 * Threshold: `warn` by default; set `PANOPTLY_DEBUG=1` to drop to `debug`.
 * Output: always to an in-memory ring buffer (2 000 records). Also written to
 * `process.stderr` when `PANOPTLY_DEBUG=1` (useful for the dev server; invisible
 * in the packaged build's absence of a terminal).
 */

type Level = 'debug' | 'info' | 'warn' | 'error'

export interface LogRecord {
  ts: number
  level: Level
  scope: string
  msg: string
  data?: unknown
}

// ── Ring buffer ───────────────────────────────────────────────────────────────

const RING_SIZE = 2_000
const ring: (LogRecord | undefined)[] = new Array(RING_SIZE)
let ringHead = 0 // next write position (monotonically increasing)

// ── Level threshold ───────────────────────────────────────────────────────────

const LEVELS: Level[] = ['debug', 'info', 'warn', 'error']
const THRESHOLD: Level = process.env['PANOPTLY_DEBUG'] ? 'debug' : 'warn'

function aboveThreshold(level: Level): boolean {
  return LEVELS.indexOf(level) >= LEVELS.indexOf(THRESHOLD)
}

// ── Redaction ─────────────────────────────────────────────────────────────────

/** Keys whose values are always replaced with `[redacted]`. */
const DENYLIST = new Set(['password', 'raw'])

function sanitize(v: unknown, depth = 0): unknown {
  if (depth > 6 || v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map((item) => sanitize(item, depth + 1))
  const out: Record<string, unknown> = {}
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    out[k] = DENYLIST.has(k) ? '[redacted]' : sanitize(val, depth + 1)
  }
  return out
}

// ── Write ─────────────────────────────────────────────────────────────────────

function write(level: Level, scope: string, msg: string, data?: unknown): void {
  if (!aboveThreshold(level)) return
  const record: LogRecord = {
    ts: Date.now(),
    level,
    scope,
    msg,
    data: data !== undefined ? sanitize(data) : undefined,
  }
  ring[ringHead % RING_SIZE] = record
  ringHead++
  if (process.env['PANOPTLY_DEBUG']) {
    const extra = record.data !== undefined ? ' ' + JSON.stringify(record.data) : ''
    process.stderr.write(`[${level.toUpperCase()}] ${scope}: ${msg}${extra}\n`)
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

export const log = {
  debug: (scope: string, msg: string, data?: unknown) => write('debug', scope, msg, data),
  info:  (scope: string, msg: string, data?: unknown) => write('info',  scope, msg, data),
  warn:  (scope: string, msg: string, data?: unknown) => write('warn',  scope, msg, data),
  error: (scope: string, msg: string, data?: unknown) => write('error', scope, msg, data),

  /**
   * Export the ring buffer, newest record first, up to `limit` records.
   * Redaction is already applied — safe to serialize and ship to the renderer.
   */
  exportRecords(limit = RING_SIZE): LogRecord[] {
    const count = Math.min(ringHead, RING_SIZE)
    const out: LogRecord[] = []
    for (let i = count - 1; i >= 0 && out.length < limit; i--) {
      const pos = (ringHead - count + i + RING_SIZE) % RING_SIZE
      const r = ring[pos]
      if (r) out.push(r)
    }
    return out
  },
}
