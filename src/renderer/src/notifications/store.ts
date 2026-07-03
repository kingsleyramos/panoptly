import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

/**
 * The app's notification store (NAV — replaces the old popup toast stack).
 *
 * Notifications no longer pop up over the content; they accumulate as a
 * most-recent-first list in the workspace rail (NotificationsSection), capped at
 * the user's "Notifications to keep" setting. The `toast` export keeps the
 * sonner-shaped API the app already calls (`toast.success('…')`,
 * `const id = toast.loading(); … toast.success(msg, { id })`, an optional
 * `action` for Undo) so every existing call site records into the rail for free.
 *
 * State is module-level (callers fire from plain functions) and exposed to React
 * via useSyncExternalStore. History is per-session — a closed app starts clean.
 */

export type NotificationKind = 'info' | 'success' | 'error' | 'warning' | 'loading'

/** An inline action rendered as a link on the notification (e.g. Undo). */
export interface NotificationAction {
  label: string
  onClick: () => void
}

export interface Notification {
  id: string
  kind: NotificationKind
  title: ReactNode
  description?: ReactNode
  /** Epoch ms when created (or last updated via an id reuse). */
  timestamp: number
  action?: NotificationAction
  /** False until the list has been on screen — drives the collapsed-rail badge. */
  read: boolean
}

interface ShowOpts {
  /** Reuse/refer to an existing notification — enables the loading → result update. */
  id?: string
  description?: ReactNode
  action?: NotificationAction
  /** Accepted for sonner-API compatibility; ignored (the rail list has no
   *  auto-dismiss — items live until cleared or evicted by the cap). */
  duration?: number
}

/** Default cap before the user's setting loads (matches DEFAULT_APP_SETTINGS). */
const DEFAULT_LIMIT = 10

// ── Module-level store ──────────────────────────────────────────────────────
let items: Notification[] = []
let limit = DEFAULT_LIMIT
let counter = 0
const subscribers = new Set<() => void>()
const nextId = (): string => `nt-${++counter}`

const emit = (): void => subscribers.forEach((f) => f())

function trim(): void {
  if (items.length > limit) items = items.slice(0, limit)
}

/** Insert a notification (newest first) or, when `id` names an existing one,
 *  update it in place — the loading → result transition. */
function show(kind: NotificationKind, title: ReactNode, opts?: ShowOpts): string {
  const id = opts?.id ?? nextId()
  const idx = items.findIndex((i) => i.id === id)
  const base: Notification = {
    id,
    kind,
    title,
    description: opts?.description,
    action: opts?.action,
    // Date.now() is fine in the renderer (this is not a workflow sandbox).
    timestamp: Date.now(),
    read: false,
  }
  if (idx >= 0) {
    // Keep position + read-state; refresh the rest (e.g. loading → success).
    items = items.map((i, k) => (k === idx ? { ...base, read: i.read } : i))
  } else {
    items = [base, ...items]
    trim()
  }
  emit()
  return id
}

function remove(id: string): void {
  if (items.some((i) => i.id === id)) {
    items = items.filter((i) => i.id !== id)
    emit()
  }
}

/** sonner-compatible surface: callable for a neutral notification + intent helpers. */
export const toast = Object.assign(
  (message: ReactNode, opts?: ShowOpts): string => show('info', message, opts),
  {
    success: (m: ReactNode, o?: ShowOpts): string => show('success', m, o),
    error: (m: ReactNode, o?: ShowOpts): string => show('error', m, o),
    warning: (m: ReactNode, o?: ShowOpts): string => show('warning', m, o),
    info: (m: ReactNode, o?: ShowOpts): string => show('info', m, o),
    loading: (m: ReactNode, o?: ShowOpts): string => show('loading', m, o),
    dismiss: (id: string): void => remove(id),
  },
)

/** Imperative controls for the rail UI (and tests). */
export const notifications = {
  /** Empty the whole list. */
  clear(): void {
    if (items.length) {
      items = []
      emit()
    }
  },
  /** Mark every item read — called when the list is on screen. */
  markAllRead(): void {
    if (items.some((i) => !i.read)) {
      items = items.map((i) => (i.read ? i : { ...i, read: true }))
      emit()
    }
  },
  /** Update the retained-history cap (from the "Notifications to keep" setting). */
  setLimit(n: number): void {
    limit = Math.max(1, Math.round(n))
    trim()
    emit()
  },
  remove,
  /** Test-only snapshot of the current list. */
  _all: (): readonly Notification[] => items,
  /** Test-only reset. */
  _reset(): void {
    items = []
    limit = DEFAULT_LIMIT
    counter = 0
    emit()
  },
}

// ── React binding ───────────────────────────────────────────────────────────
function subscribe(cb: () => void): () => void {
  subscribers.add(cb)
  return () => void subscribers.delete(cb)
}
const getSnapshot = (): Notification[] => items

/** Subscribe a component to the notification list + its unread count. */
export function useNotifications(): { items: Notification[]; unreadCount: number } {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  let unreadCount = 0
  for (const i of list) if (!i.read) unreadCount++
  return { items: list, unreadCount }
}
