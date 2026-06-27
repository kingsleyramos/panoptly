/** Shared constants + tiny helpers for the inspector views. */

/** Soft reference for the RAM meter fill (the exact MB value is authoritative). */
export const RAM_METER_REF_MB = 1024

/** Page-zoom steps offered in the inspector's per-cell zoom menu (1 = reset). */
export const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5] as const

/** Browser-status → header pill label + colour. */
export const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  live: { label: 'LIVE', color: 'var(--status-live)' },
  loading: { label: 'LOADING', color: 'var(--status-loading)' },
  idle: { label: 'IDLE', color: 'var(--status-idle)' },
  dead: { label: 'DEAD', color: 'var(--status-dead)' },
  error: { label: 'ERROR', color: 'var(--status-dead)' },
  crashed: { label: 'CRASHED', color: 'var(--status-crashed)' },
}

/** Copy to clipboard, best-effort (no-op on empty / failure). */
export function copy(text?: string): void {
  if (text) void navigator.clipboard.writeText(text).catch(() => {})
}

/** Hostname of a URL, or the raw string when it doesn't parse. */
export function safeHost(url: string): string {
  try {
    return new URL(url).hostname || url
  } catch {
    return url
  }
}
