import { SpinnerIcon } from '../ui/icons'
import { useLaunchProgress } from '../hooks/useLaunchProgress'
import './launchProgress.css'

/**
 * A floating banner shown while a multi-wave batch launch is in flight (e.g.
 * opening 100 cells), with live progress and a Cancel button. Cancel stops the
 * remaining waves; cells already opened stay. Only appears for cancellable
 * (multi-wave) launches — a single wave starts all at once.
 */
export function LaunchProgressBanner(): JSX.Element | null {
  const { total, done, active } = useLaunchProgress()
  if (!active) return null
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  return (
    <div className="launch-progress" role="status" aria-live="polite" data-testid="launch-progress">
      <SpinnerIcon size={14} className="launch-progress__spinner" />
      <span className="launch-progress__label">
        Launching <strong>{done}</strong> of <strong>{total}</strong> cells…
      </span>
      <div className="launch-progress__track" aria-hidden>
        <div className="launch-progress__fill" style={{ width: `${pct}%` }} />
      </div>
      <button
        type="button"
        className="launch-progress__cancel"
        onClick={() => void window.panoptly.cancelLaunchBatch()}
      >
        Cancel
      </button>
    </div>
  )
}
