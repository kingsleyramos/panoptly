import { LayoutGridIcon, ListIcon, RocketIcon, ShieldIcon } from '../ui/icons'
import { Dialog, DialogContent, cx } from '../ui'
import './starter.css'

export interface StarterDialogProps {
  open: boolean
  /** Card 1 — guide to the toolbar to broadcast one URL across all cells. */
  onSameUrl: () => void
  /** Card 2 — open the list-import flow (URLs / proxies / labels per line). */
  onImportList: () => void
  /** Card 3 (recommended) — open the rail to set up proxy pools first. */
  onSetupProxies: () => void
  /** Card 4 / Esc / backdrop — dismiss and explore a blank workspace. */
  onDismiss: () => void
}

/**
 * First-run starter — a 2×2 grid of on-ramps. Each card closes the modal and
 * routes or guides the user; none launch directly (the toolbar does that).
 * Shown once on first run, and can be reopened later via the workspace menu's
 * "New session".
 */
export function StarterDialog({ open, onSameUrl, onImportList, onSetupProxies, onDismiss }: StarterDialogProps): JSX.Element {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onDismiss() }}>
      <DialogContent title="Welcome to Panoptly" width={680}>
        <span className="starter__sub">A control room for isolated browsing at scale. How would you like to start?</span>
        <div className="starter__cards">
          <button className={cx('starter__card', 'starter__card--accent')} onClick={onSameUrl}>
            <span className="starter__head">
              <RocketIcon size={18} /> Same URL · all cells
            </span>
            <span className="starter__desc">Enter one URL and launch it across every cell simultaneously, the fastest way to start.</span>
          </button>

          <button className="starter__card" onClick={onImportList}>
            <span className="starter__head">
              <ListIcon size={18} /> Import list
            </span>
            <span className="starter__desc">Paste URLs, proxies, and labels — each line becomes its own isolated cell.</span>
          </button>

          <button className="starter__card" onClick={onSetupProxies}>
            <span className="starter__recommended">RECOMMENDED</span>
            <span className="starter__head">
              <ShieldIcon size={18} /> Set up proxies first
            </span>
            <span className="starter__desc">Create proxy pools in the left sidebar, then assign to cells. Ensures each cell gets its own isolated IP.</span>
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
