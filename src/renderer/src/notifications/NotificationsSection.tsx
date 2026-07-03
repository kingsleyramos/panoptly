import { useEffect, useReducer, useState } from 'react'
import { CloseIcon, ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from '../ui/icons'
import { IconButton, Spinner } from '../ui'
import { RailSection } from '../shell/rail/RailSection'
import { getRailNotificationsOpen, setRailNotificationsOpen } from '../lib/uiState'
import { useNotifications, notifications } from './store'
import './notifications.css'

/**
 * The workspace rail's Notifications list (NAV — under Launch presets). Every
 * `toast.*` call lands here, most-recent first, capped by the "Notifications to
 * keep" setting. Some carry an Undo action (e.g. a deleted preset). Being on
 * screen marks the list read, so the collapsed-rail badge only counts what the
 * user hasn't seen.
 */

const KIND_ICON = {
  info: InfoIcon,
  success: SuccessIcon,
  error: ErrorIcon,
  warning: WarningIcon,
} as const

/** Compact "how long ago" label; recomputed on the section's periodic tick. */
export function timeAgo(ts: number, now: number): string {
  const s = Math.max(0, Math.round((now - ts) / 1000))
  if (s < 45) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.round(h / 24)}d ago`
}

export function NotificationsSection(): JSX.Element {
  const { items, unreadCount } = useNotifications()
  const [open, setOpen] = useState(getRailNotificationsOpen)
  const toggle = (): void => setOpen((o) => { setRailNotificationsOpen(!o); return !o })

  // On screen = seen: clear the unread flags whenever the visible list changes,
  // but only while the section is OPEN (a collapsed section keeps its unread
  // count so the header badge still signals new activity). markAllRead no-ops
  // once nothing is unread, so this settles in one extra pass.
  useEffect(() => {
    if (open) notifications.markAllRead()
  }, [items, open])

  // Refresh the relative timestamps without a per-row timer.
  const [, tick] = useReducer((x: number) => x + 1, 0)
  useEffect(() => {
    const t = setInterval(tick, 30_000)
    return () => clearInterval(t)
  }, [])
  const now = Date.now()

  const clearBtn =
    items.length > 0 ? (
      <button
        type="button"
        className="notifications__clear"
        onClick={() => notifications.clear()}
        title="Clear all notifications"
      >
        Clear
      </button>
    ) : undefined

  return (
    <RailSection title="Notifications" open={open} onToggle={toggle} count={unreadCount} headerAction={clearBtn}>
      {items.length === 0 ? (
        <div className="workspace-rail__empty">No notifications yet.</div>
      ) : (
        <ul className="notifications__list">
          {items.map((n) => {
            const Icon = n.kind === 'loading' ? null : KIND_ICON[n.kind]
            return (
              <li key={n.id} className={`notifications__item notifications__item--${n.kind}`}>
                <span className="notifications__icon" aria-hidden>
                  {n.kind === 'loading' ? <Spinner size={14} /> : Icon && <Icon size={14} />}
                </span>
                <div className="notifications__body">
                  <div className="notifications__title">{n.title}</div>
                  {n.description != null && <div className="notifications__desc">{n.description}</div>}
                  <div className="notifications__meta">
                    <span className="notifications__time">{timeAgo(n.timestamp, now)}</span>
                    {n.action && (
                      <button
                        type="button"
                        className="notifications__action"
                        onClick={() => {
                          n.action?.onClick()
                          notifications.remove(n.id)
                        }}
                      >
                        {n.action.label}
                      </button>
                    )}
                  </div>
                </div>
                <span className="notifications__dismiss">
                  <IconButton size="sm" aria-label="Dismiss notification" onClick={() => notifications.remove(n.id)}>
                    <CloseIcon size={13} />
                  </IconButton>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </RailSection>
  )
}
