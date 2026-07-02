import * as React from 'react'
import type { LaunchPreset } from '../../../shared/types'

/** Number of cells a preset launches — the longest of its three columns. */
export function presetCellCount(p: Pick<LaunchPreset, 'labels' | 'urls' | 'proxies'>): number {
  const lines = (s: string): number => {
    const parts = s.split('\n')
    while (parts.length && parts[parts.length - 1].trim() === '') parts.pop()
    return parts.length
  }
  return Math.max(lines(p.labels), lines(p.urls), lines(p.proxies))
}

export interface UseLaunchPresets {
  presets: LaunchPreset[]
  /** Save (or overwrite by name) the three columns as a preset. */
  save: (name: string, cols: { labels: string; urls: string; proxies: string }) => void
  remove: (id: string) => void
}

/**
 * Launch presets, owned by main (persisted in the workspace file). Loads once,
 * then stays in sync via the PRESETS_UPDATE push — so a workspace restore, or a
 * "Save as preset" from the Launch sheet, updates every consumer (NAV-01).
 */
export function useLaunchPresets(): UseLaunchPresets {
  const [presets, setPresets] = React.useState<LaunchPreset[]>([])

  React.useEffect(() => {
    let cancelled = false
    void window.panoptly.preset.list().then((list) => {
      if (!cancelled) setPresets(list)
    })
    const off = window.panoptly.on.presetsUpdate((list) => setPresets(list))
    return () => {
      cancelled = true
      off()
    }
  }, [])

  const save = React.useCallback((name: string, cols: { labels: string; urls: string; proxies: string }): void => {
    if (!name.trim()) return
    void window.panoptly.preset.save(name, cols.labels, cols.urls, cols.proxies).then(setPresets)
  }, [])
  const remove = React.useCallback((id: string): void => {
    void window.panoptly.preset.delete(id).then(setPresets)
  }, [])

  return { presets, save, remove }
}
