import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { LiveView } from '../LiveView'
import '../../../../../test-setup'
import type { InspectorCell, InspectorProps } from '../Inspector.types'
import type { CellProxyVerifiedPayload } from '../../../../../shared/types'

const pv = (o: Partial<CellProxyVerifiedPayload>): CellProxyVerifiedPayload => ({
  slotIndex: 0, ip: '203.0.113.7', geo: 'SF, US', dead: false, direct: false, countryCode: 'US',
  leakChecked: true, webrtcChecked: true, webrtcLeak: false, ...o,
})

function renderLive(cell: Partial<InspectorCell>, props: Partial<InspectorProps> = {}): void {
  const full: InspectorCell = {
    slotIndex: 0, isLive: true, hasProxy: false, muted: false, soloed: false, isLeader: false,
    status: 'live', url: 'https://example.com', ...cell,
  }
  render(
    <LiveView
      cell={full}
      mirroring={false}
      disableWebRtc
      emulationMode="off"
      viewportWidth={0}
      onCollapse={vi.fn()}
      {...props}
    />,
  )
}

// INS-02/03: the verification area is split into an always-neutral Exit IP
// section + a Proxy section that holds the checks. A no-proxy user must never be
// shown proxy checks (red ✕), and a leak must read loudly.
describe('LiveView — Exit IP / Proxy split (INS-02/03)', () => {
  beforeEach(() => {
    localStorage.clear() // reset the persisted Proxy-section open state
  })

  it('a no-proxy cell shows a neutral DIRECT source pill and NO proxy checks', () => {
    renderLive({ hasProxy: false, proxyVerified: pv({ direct: true }) })
    expect(screen.getByText('DIRECT · your real IP')).toBeTruthy()
    // The proxy-verification checks must not appear for a no-proxy cell.
    expect(screen.queryByText('Traffic proxied')).toBeNull()
    expect(screen.queryByText('Real IP hidden')).toBeNull()
  })

  it('a leaking proxied cell reads REAL IP EXPOSED (pill + verdict, section forced open)', () => {
    renderLive({
      hasProxy: true,
      proxy: { host: 'gw.io', port: 8080, raw: 'gw.io:8080', valid: true },
      proxyVerified: pv({ direct: true }),
    })
    // Loud in two places: the always-visible source pill and the verdict box.
    expect(screen.getAllByText('REAL IP EXPOSED').length).toBeGreaterThanOrEqual(2)
    // The checks are visible (section forced open by the leak).
    expect(screen.getByText('Traffic proxied')).toBeTruthy()
  })

  it('a healthy proxied cell shows VIA PROXY and a tri-state "—" geo check when no location is set', () => {
    renderLive({
      hasProxy: true,
      proxy: { host: 'gw.io', port: 8080, raw: 'gw.io:8080', valid: true },
      proxyVerified: pv({ direct: false }),
      // no locationOverride → "Geo matches proxy" is not-applicable, shown as "—", never a red ✕
    })
    expect(screen.getByText('VIA PROXY')).toBeTruthy()
    const geo = screen.getByText('Geo matches proxy')
    expect(geo).toHaveClass('inspector__check-label--hint')
  })
})
