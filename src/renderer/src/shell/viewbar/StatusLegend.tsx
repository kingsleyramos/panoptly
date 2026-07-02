import { ParkIcon } from '../../ui/icons'
import { Dot, cx } from '../../ui'
import type { AppShellProps } from '../AppShell.types'
import '../appshell.css'

/** View-bar status tally: "Live" is always shown as the anchor; every other
 *  tally (Loading / Idle / Dead / Crashed / Proxy fail / Leak) appears only
 *  once its count is non-zero, so a quiet grid doesn't read as a wall of
 *  "0 X" noise. */
export function StatusLegend({ counts }: { counts: AppShellProps['statusCounts'] }): JSX.Element {
  const items = [
    { n: counts.live, label: 'Live', c: 'var(--status-live)', pulse: false, always: true },
    { n: counts.loading, label: 'Loading', c: 'var(--status-loading)', pulse: true, always: false },
    { n: counts.idle, label: 'Idle', c: 'var(--status-idle)', pulse: false, always: false },
    { n: counts.dead, label: 'Dead', c: 'var(--status-dead)', pulse: false, always: false },
    { n: counts.crashed, label: 'Crashed', c: 'var(--status-crashed)', pulse: false, always: false },
    { n: counts.proxyDead, label: 'Proxy fail', c: 'var(--status-dead)', pulse: false, always: false },
    // A leak looks "verified" but exposes the real IP — surface it loudly (pulsing)
    // whenever non-zero so it can't hide behind a green-looking grid.
    { n: counts.proxyLeak, label: 'Leak', c: 'var(--status-dead)', pulse: true, always: false },
  ].filter((i) => i.always || i.n > 0)
  return (
    <div className="status-legend" role="status" aria-live="polite">
      {items.map((i) => (
        <span key={i.label} className="status-legend__item" title={`${i.n} ${i.label}`}>
          <Dot color={i.c} pulse={i.pulse} />
          <span className="status-legend__count">{i.n}</span>
          <span>{i.label}</span>
        </span>
      ))}
      {counts.parked > 0 && (
        <span className={cx('status-legend__item', 'status-legend__item--parked')} title={`${counts.parked} parked`}>
          <ParkIcon size={11} />
          <span className="status-legend__count">{counts.parked}</span>
          <span>parked</span>
        </span>
      )}
    </div>
  )
}
