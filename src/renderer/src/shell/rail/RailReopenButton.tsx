import { ChevronRightIcon } from '../../ui/icons'
import './workspacerail.css'

/** Slim affordance to re-open the rail after it's collapsed (a 26px strip). */
export function RailReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <div className="workspace-rail__collapsed-strip">
      <button className="workspace-rail__collapsed-expand" onClick={onClick} aria-label="Open workspace rail">
        <ChevronRightIcon size={16} />
      </button>
    </div>
  )
}
