import { ChevronRightIcon } from '../../ui/icons'
import { useNotifications } from '../../notifications/store'
import './workspacerail.css'

/** Slim affordance to re-open the rail after it's collapsed (a 26px strip).
 *  Carries an unread-notification badge so new activity isn't lost while the
 *  rail (which holds the notifications list) is closed. */
export function RailReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  const { unreadCount } = useNotifications()
  return (
    <div className="workspace-rail__collapsed-strip">
      <button
        className="workspace-rail__collapsed-expand"
        onClick={onClick}
        aria-label={unreadCount > 0 ? `Open workspace rail (${unreadCount} new)` : 'Open workspace rail'}
      >
        <ChevronRightIcon size={16} />
        {unreadCount > 0 && (
          <span className="workspace-rail__unread-badge" aria-hidden>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </div>
  )
}
