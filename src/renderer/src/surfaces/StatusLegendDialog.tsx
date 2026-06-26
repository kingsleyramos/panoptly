import { InfoIcon } from '../ui/icons'
import { Dialog, DialogTrigger, DialogContent, IconButton, Dot } from '../ui'
import { useCellOverlay } from '../hooks/useCellOverlay'
import s from './statusLegendDialog.module.css'

/** The seven cell statuses + the two session sub-states (engineering-handoff §3). */
const STATES: Array<{ color: string; label: string; desc: string }> = [
  { color: 'var(--status-live)', label: 'Live', desc: 'Browser running, page loaded.' },
  { color: 'var(--status-loading)', label: 'Loading', desc: 'Navigation or resources in progress.' },
  { color: 'var(--status-idle)', label: 'Idle', desc: 'Slot empty — no session. Click to launch.' },
  { color: 'var(--status-dead)', label: 'Dead', desc: 'Failed to load — proxy error, timeout, or refused. Fix the proxy and reload.' },
  { color: 'var(--status-crashed)', label: 'Crashed', desc: 'The browser process died. Auto-recovers with backoff.' },
  { color: 'var(--status-idle)', label: 'Parked', desc: 'Set aside dormant — config kept, zero memory. Restore from the rail.' },
  { color: 'var(--status-dead)', label: 'Direct (leak)', desc: 'Proxy invalid — your real IP would be exposed. Fail-closed: the cell stays dead unless you opt into direct fallback.' },
]

const SESSIONS: Array<{ label: string; desc: string }> = [
  { label: 'Persistent', desc: 'Cookies and storage survive closing; restored on reopen.' },
  { label: 'Ephemeral', desc: 'Everything is wiped on close; each launch is fresh.' },
]

/** Scope-bar "?" — a reference for every cell status. */
export function StatusLegendDialog(): JSX.Element {
  const onOpenChange = useCellOverlay()
  return (
    <Dialog onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <IconButton aria-label="Status legend" size="sm">
          <InfoIcon size={16} />
        </IconButton>
      </DialogTrigger>
      <DialogContent title="Status legend" description="What each cell status means." width={480}>
        <div className={s['status-legend-dialog__list']}>
          <div className={s['status-legend-dialog__group-label']}>Browser status</div>
          {STATES.map((st) => (
            <div key={st.label} className={s['status-legend-dialog__row']}>
              <span className={s['status-legend-dialog__dot-col']}>
                <Dot color={st.color} />
              </span>
              <span className={s['status-legend-dialog__label']}>{st.label}</span>
              <span className={s['status-legend-dialog__desc']}>{st.desc}</span>
            </div>
          ))}
          <div className={s['status-legend-dialog__group-label']}>Session</div>
          {SESSIONS.map((se) => (
            <div key={se.label} className={s['status-legend-dialog__row']}>
              <span className={s['status-legend-dialog__dot-col']} />
              <span className={s['status-legend-dialog__label']}>{se.label}</span>
              <span className={s['status-legend-dialog__desc']}>{se.desc}</span>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
