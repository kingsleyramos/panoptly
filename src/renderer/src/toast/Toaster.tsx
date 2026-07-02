import { useEffect, useReducer, useRef, type ReactNode } from 'react'
import { Spinner, cx } from '../ui'
import { CloseIcon, ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from '../ui/icons'
import './toaster.css'

/**
 * Custom toast surface. Keeps the same
 * sonner-shaped `toast` API the app already calls (`toast.success('…')`,
 * `const id = toast.loading(); … toast.success(msg, { id })`) — backed by a
 * module-level store so callers fire toasts from plain functions, with
 * `PanoptlyToaster` rendering the bottom-right stack.
 */

export const TOASTER_ID = 'panoptly-toaster'

type Kind = 'info' | 'success' | 'error' | 'warning' | 'loading'

interface ToastOpts {
  /** Reuse/refer to an existing toast — enables the loading → result update. */
  id?: string
  /** ms before auto-dismiss; -1 keeps it until updated/dismissed. */
  duration?: number
  /** Secondary line under the title. */
  description?: ReactNode
  /** Optional action (e.g. "Undo") rendered as a link. */
  action?: { label: string; onClick: () => void }
}

interface ToastItem {
  id: string
  kind: Kind
  message: ReactNode
  description?: ReactNode
  action?: { label: string; onClick: () => void }
}

// Mirrors sonner's feel: results linger briefly, errors longer, loading persists.
const DEFAULT_TIMEOUT: Record<Kind, number> = {
  info: 3500,
  success: 3500,
  error: 6000,
  warning: 5000,
  loading: -1,
}

// COMP-10: a leading icon per kind (loading keeps its Spinner) — kind was
// previously communicated by border color alone.
const KIND_ICON: Partial<Record<Kind, typeof InfoIcon>> = {
  info: InfoIcon,
  success: SuccessIcon,
  error: ErrorIcon,
  warning: WarningIcon,
}

// ── module-level store ──────────────────────────────────────────────────────
let items: ToastItem[] = []
const subscribers = new Set<() => void>()
const timers = new Map<string, ReturnType<typeof setTimeout>>()
let counter = 0
const nextId = (): string => `pt-${++counter}`

const emit = (): void => subscribers.forEach((f) => f())

function clearTimer(id: string): void {
  const t = timers.get(id)
  if (t) {
    clearTimeout(t)
    timers.delete(id)
  }
}
function arm(id: string, timeout: number): void {
  clearTimer(id)
  if (timeout > 0) timers.set(id, setTimeout(() => remove(id), timeout))
}
function remove(id: string): void {
  clearTimer(id)
  if (items.some((i) => i.id === id)) {
    items = items.filter((i) => i.id !== id)
    emit()
  }
}

function show(kind: Kind, message: ReactNode, opts?: ToastOpts): string {
  const id = opts?.id ?? nextId()
  const item: ToastItem = { id, kind, message, description: opts?.description, action: opts?.action }
  const exists = items.some((i) => i.id === id)
  items = exists ? items.map((i) => (i.id === id ? item : i)) : [...items, item]
  arm(id, opts?.duration ?? DEFAULT_TIMEOUT[kind])
  emit()
  return id
}

/** sonner-compatible surface: callable for a neutral toast, with intent helpers. */
export const toast = Object.assign(
  (message: ReactNode, opts?: ToastOpts): string => show('info', message, opts),
  {
    success: (m: ReactNode, o?: ToastOpts): string => show('success', m, o),
    error: (m: ReactNode, o?: ToastOpts): string => show('error', m, o),
    warning: (m: ReactNode, o?: ToastOpts): string => show('warning', m, o),
    info: (m: ReactNode, o?: ToastOpts): string => show('info', m, o),
    loading: (m: ReactNode, o?: ToastOpts): string => show('loading', m, o),
    dismiss: (id: string): void => remove(id),
  },
)

/** Mounts the toast surface; subscribes to the module-level store. */
export function PanoptlyToaster(): JSX.Element {
  const [, force] = useReducer((x: number) => x + 1, 0)
  const paused = useRef<Set<string>>(new Set())
  useEffect(() => {
    subscribers.add(force)
    return () => void subscribers.delete(force)
  }, [])

  return (
    <div className="toaster" role="region" aria-label="Notifications" aria-live="polite" aria-atomic="false">
      {items.map((t) => {
        const KindIcon = KIND_ICON[t.kind]
        return (
        <div
          key={t.id}
          className={cx('toast', `toast--${t.kind}`)}
          // Pause-on-hover: stop the dismiss timer; restart when the pointer leaves.
          onMouseEnter={() => {
            paused.current.add(t.id)
            clearTimer(t.id)
          }}
          onMouseLeave={() => {
            paused.current.delete(t.id)
            arm(t.id, DEFAULT_TIMEOUT[t.kind])
          }}
        >
          {t.kind === 'loading' ? <Spinner size={16} /> : KindIcon && <KindIcon size={16} className={`toast__icon toast__icon--${t.kind}`} aria-hidden />}
          <div className="toast__body">
            <div className="toast__title">{t.message}</div>
            {t.description != null && <div className="toast__desc">{t.description}</div>}
            {t.action && (
              <button className="toast__action" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </div>
          <button className="toast__close" aria-label="Dismiss" onClick={() => remove(t.id)}>
            <CloseIcon size={14} />
          </button>
        </div>
        )
      })}
    </div>
  )
}
