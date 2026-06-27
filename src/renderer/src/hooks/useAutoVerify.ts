import { useEffect, useRef } from 'react'
import type { CellInfo, CellProxyVerifiedPayload } from '../../../shared/types'

const POLL_MS       = 15_000
const RETRY_DEAD_MS = 30_000
const RECHECK_OK_MS = 3 * 60_000

/** Periodically re-verifies each live cell's proxy (or pings the echo for
 *  direct / no-proxy cells). Dead proxies retry every 30 s; healthy ones
 *  refresh every 3 minutes. Reads the latest data through refs so the
 *  setInterval is stable and never needs recreating. */
export function useAutoVerify(
    cells: CellInfo[],
    proxyVerified: Map<number, CellProxyVerifiedPayload>,
): void {
    const cellsRef = useRef(cells)
    cellsRef.current = cells
    const pvRef = useRef(proxyVerified)
    pvRef.current = proxyVerified
    const lastVerifyTimeRef = useRef<Map<number, number>>(new Map())

    // Stamp the first time each slot's verification result arrives so the
    // re-verify timers start from that point, not from when the hook mounted.
    useEffect(() => {
        const now = Date.now()
        for (const [slot] of proxyVerified) {
            if (!lastVerifyTimeRef.current.has(slot)) {
                lastVerifyTimeRef.current.set(slot, now)
            }
        }
    }, [proxyVerified])

    useEffect(() => {
        const tick = (): void => {
            const now = Date.now()
            for (const cell of cellsRef.current) {
                if (cell.state !== 'live') continue
                const slot = cell.slotIndex
                const pv = pvRef.current.get(slot)
                const hasProxy = !!cell.proxy?.raw
                const elapsed = now - (lastVerifyTimeRef.current.get(slot) ?? 0)

                if (!hasProxy) {
                    // Direct cell: still ping the echo to show the real exit IP.
                    const hasIp = !!pv && !pv.dead && !!pv.ip
                    if ((!hasIp && elapsed >= RETRY_DEAD_MS) || (hasIp && elapsed >= RECHECK_OK_MS)) {
                        window.panoptly.cell.verify(slot)
                        lastVerifyTimeRef.current.set(slot, now)
                    }
                    continue
                }

                if (!pv) continue // initial verify in-flight — don't pile on

                if ((pv.dead && elapsed >= RETRY_DEAD_MS) || (!pv.dead && elapsed >= RECHECK_OK_MS)) {
                    window.panoptly.cell.verify(slot)
                    lastVerifyTimeRef.current.set(slot, now)
                }
            }
        }
        const id = setInterval(tick, POLL_MS)
        return () => clearInterval(id)
    }, []) // stable — reads from refs
}
