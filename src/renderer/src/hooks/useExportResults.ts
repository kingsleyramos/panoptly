import { useCallback, useRef } from 'react'
import { toast } from '../toast/Toaster'
import { parseProxyLine } from '../../../shared/proxyParser'
import { buildExportRows, formatResults, type ResultsExportSpec } from '../lib/exportData'
import type { CellInfo, CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

/** Classify a cell's proxy status for the export table.
 *  A leak (proxy configured but exit IP equals the real IP) must export as
 *  'leak', never as 'verified' — the two are distinct security states. */
export function deriveProxyStatusKey(
    rawProxy: string,
    ver: { dead?: boolean; direct?: boolean } | undefined,
    live: boolean,
): 'none' | 'unreachable' | 'leak' | 'verified' | 'checking' {
    if (!rawProxy) return 'none'
    if (ver?.dead) return 'unreachable'
    if (ver?.direct) return 'leak'
    if (ver) return 'verified'
    if (live) return 'checking'
    return 'none'
}

/** Builds and saves an Export Results file from the current cell state.
 *  The returned callback is stable (useCallback([], [])) — wire it directly
 *  into IPC listeners without re-subscribing on every render. */
export function useExportResults(
    cells: CellInfo[],
    navStates: Map<number, CellNavStatePayload>,
    proxyVerified: Map<number, CellProxyVerifiedPayload>,
): (spec: ResultsExportSpec) => Promise<void> {
    const cellsRef = useRef(cells)
    cellsRef.current = cells
    const navRef = useRef(navStates)
    navRef.current = navStates
    const pvRef = useRef(proxyVerified)
    pvRef.current = proxyVerified

    return useCallback(async (spec: ResultsExportSpec): Promise<void> => {
        const cs = cellsRef.current
        const ns = navRef.current
        const pv = pvRef.current

        const rows = cs
            .filter(
                (c) =>
                    c.state === 'live' ||
                    c.state === 'parked' ||
                    c.state === 'placeholder' ||
                    !!c.proxy?.raw ||
                    !!(ns.get(c.slotIndex)?.url),
            )
            .map((c) => {
                const nav = ns.get(c.slotIndex)
                const ver = pv.get(c.slotIndex)
                const rawProxy = c.proxy?.raw || ''
                const parsed = rawProxy ? parseProxyLine(rawProxy) : null
                const live = c.state === 'live'
                return {
                    i: c.slotIndex,
                    label: c.label || '',
                    rawProxy,
                    parsedProxy:
                        parsed?.valid
                            ? { valid: true as const, host: parsed.host, port: parsed.port }
                            : null,
                    verification: ver
                        ? { ip: ver.ip ?? '', geo: ver.geo ?? '', dead: !!ver.dead }
                        : undefined,
                    displayUrl: nav?.url || c.url || '',
                    browserStatusKey: live
                        ? (c.status ?? 'live')
                        : c.state === 'parked'
                          ? 'parked'
                          : 'empty',
                    proxyStatusKey: deriveProxyStatusKey(rawProxy, ver, live),
                }
            })

        const exportRows = buildExportRows(rows, spec.liveOnly)
        if (exportRows.length === 0) {
            toast.error('No data to export')
            return
        }
        const content = formatResults(exportRows, spec)
        const filename = `panoptly-${new Date().toISOString().slice(0, 10)}.${spec.format}`
        const savedPath = await window.panoptly.exportResults({
            content,
            filename,
            extension: spec.format,
        })
        if (savedPath)
            toast.success(`Exported ${exportRows.length} rows → ${filename}`, {
                action: {
                    label: 'Show in folder',
                    onClick: () => void window.panoptly.revealPath(savedPath),
                },
            })
    }, [])
}
