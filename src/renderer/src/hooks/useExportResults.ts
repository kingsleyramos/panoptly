import { useCallback, useRef } from 'react'
import { toast } from '../notifications/store'
import { parseProxyLine } from '../../../shared/proxyParser'
import { buildExportRows, formatResults, type ResultsExportSpec } from '../lib/exportData'
import type { CellInfo, CellNavStatePayload, CellProxyVerifiedPayload } from '../../../shared/types'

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
                    // A leak (proxy set but exit IP == real IP) must not export as
                    // 'verified' — it's a real-IP exposure, recorded distinctly.
                    proxyStatusKey: !rawProxy
                        ? 'none'
                        : ver?.dead
                          ? 'unreachable'
                          : ver?.direct
                            ? 'leak'
                            : ver
                              ? 'verified'
                              : live
                                ? 'checking'
                                : 'none',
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
