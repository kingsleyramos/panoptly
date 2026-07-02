import { LayoutGridIcon, ListIcon } from '../ui/icons'
import { Dialog, DialogContent, cx } from '../ui'
import './starter.css'

export interface StarterDialogProps {
  open: boolean
  /** Card 1 (recommended) — open the list-import flow (URLs / proxies / labels per line). */
  onImportList: () => void
  /** Card 2 / Esc / backdrop — dismiss and explore a blank workspace. */
  onDismiss: () => void
}

/**
 * First-run starter — a row of on-ramps. Each card closes the modal and routes
 * or guides the user; none launch directly (the toolbar does that). Shown once
 * on first run, and can be reopened later via the workspace menu's "New session".
 *
 * ONB-02/04: this used to be a 2×2 grid with a "Same URL · all cells" card
 * promising a single-URL broadcast the Launch sheet didn't actually do, plus a
 * near-duplicate "Import list" card, plus two competing "pick me" signals. The
 * broadcast feature (dedicated "Apply to all rows" buttons) is real now, but
 * lives IN the Launch sheet, not as a separate promise here.
 *
 * NAV-01 follow-up: the former "Set up proxies first" card routed to a proxy-pool
 * store in the rail that no longer exists (pools became per-workspace Launch
 * presets, created from the Launch sheet — so a first-run user has none yet).
 * Rather than a card promising a step that's gone, the proxy-isolation message
 * folds into the launch card, and the starter is down to two honest on-ramps.
 */
export function StarterDialog({ open, onImportList, onDismiss }: StarterDialogProps): JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onDismiss() }}>
      <DialogContent title="Welcome to Panoptly" width={680}>
        <span className="starter__sub">A control room for isolated browsing at scale. How would you like to start?</span>
        <div className="starter__cards">
          <button className={cx('starter__card', 'starter__card--accent')} onClick={onImportList}>
            <span className="starter__recommended">RECOMMENDED</span>
            <span className="starter__head">
              <ListIcon size={18} /> Launch from a list
            </span>
            <span className="starter__desc">Paste URLs and proxies, one line per cell — each cell gets its own isolated IP. A single line applies to every row.</span>
          </button>

          <button className="starter__card" onClick={onDismiss}>
            <span className="starter__head">
              <LayoutGridIcon size={18} /> Start blank
            </span>
            <span className="starter__desc">Explore the empty workspace and launch cells whenever you're ready.</span>
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
