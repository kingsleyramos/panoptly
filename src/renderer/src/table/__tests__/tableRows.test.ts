import { describe, it, expect } from 'vitest'
import { buildTableRows, type CellInfoT } from '../tableRows'
import type { CellNavStatePayload, CellProxyVerifiedPayload } from '../../../../shared/types'

const NAV = new Map<number, CellNavStatePayload>()
const PV = new Map<number, CellProxyVerifiedPayload>()
const STAT = new Map<number, { ramMb: number; cpuPercent: number }>()

function cell(over: Partial<CellInfoT>): CellInfoT {
  return { slotIndex: 0, state: 'empty', status: 'idle', muted: false, ...over } as CellInfoT
}

describe('buildTableRows', () => {
  it('lists only active cells and numbers pos by packed position', () => {
    // An empty pad is skipped; live/placeholder/has-proxy/has-url all list.
    const rows = buildTableRows(
      [
        cell({ slotIndex: 0, state: 'empty' }), // inactive → skipped
        cell({ slotIndex: 1, state: 'live', status: 'live' }),
        cell({ slotIndex: 2, state: 'placeholder' }),
      ],
      NAV,
      PV,
      STAT,
    )
    expect(rows.map((r) => r.i)).toEqual([1, 2])
    expect(rows.map((r) => r.pos)).toEqual([1, 2]) // packed, gap-free
  })

  it('lists a parked cell with its last-known label and a "parked" status', () => {
    const rows = buildTableRows(
      [cell({ slotIndex: 0, state: 'parked', label: 'US-West', partition: 'p0' })],
      NAV,
      PV,
      STAT,
    )
    expect(rows).toHaveLength(1)
    expect(rows[0].statusLabel).toBe('parked')
    expect(rows[0].label).toBe('US-West')
    expect(rows[0].partition).toBe('p0')
  })

  it('maps proxy status: direct→none, verified, dead→down, pending→checking', () => {
    const direct = buildTableRows([cell({ slotIndex: 0, state: 'live', status: 'live' })], NAV, PV, STAT)
    expect(direct[0].pstatus).toBe('none')

    const proxied = (over: Partial<CellInfoT>): CellInfoT =>
      cell({ state: 'live', status: 'live', proxy: { host: 'gw', port: 8080, raw: 'gw:8080', valid: true }, ...over })

    const pvVerified = new Map([[0, { slotIndex: 0, ip: '1.2.3.4', geo: 'X', dead: false } as CellProxyVerifiedPayload]])
    expect(buildTableRows([proxied({})], NAV, pvVerified, STAT)[0].pstatus).toBe('verified')

    const pvDead = new Map([[0, { slotIndex: 0, ip: '', geo: '', dead: true } as CellProxyVerifiedPayload]])
    expect(buildTableRows([proxied({})], NAV, pvDead, STAT)[0].pstatus).toBe('down')

    // Proxied, no verification yet → checking.
    expect(buildTableRows([proxied({})], NAV, PV, STAT)[0].pstatus).toBe('checking')

    // Proxied but exit IP == real IP (direct: true) → LEAK, never 'verified'.
    const pvLeak = new Map([[0, { slotIndex: 0, ip: '1.2.3.4', geo: 'X', dead: false, direct: true } as CellProxyVerifiedPayload]])
    expect(buildTableRows([proxied({})], NAV, pvLeak, STAT)[0].pstatus).toBe('leak')
  })

  it('reports the real Result and "error" label for a failed load, never a stale 200', () => {
    const nav = new Map([[0, { slotIndex: 0, url: 'x', canGoBack: false, canGoForward: false, isLoading: false, httpStatus: 200 }]])
    // Net-level failure (negative code) → no HTTP result.
    const net = buildTableRows([cell({ slotIndex: 0, state: 'live', status: 'dead', loadError: { code: -105, description: 'DNS' } })], nav, PV, STAT)
    expect(net[0].statusLabel).toBe('error')
    expect(net[0].httpStatus).toBeNull()
    // HTTP error → the real code.
    const http = buildTableRows([cell({ slotIndex: 0, state: 'live', status: 'dead', loadError: { code: 502, description: 'HTTP 502' } })], nav, PV, STAT)
    expect(http[0].httpStatus).toBe(502)
  })
})
