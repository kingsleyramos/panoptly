import * as React from 'react'
import { useEffect } from 'react'
import {
  Toaster,
  useToastController,
  Toast,
  ToastTitle,
  ToastBody,
  ToastFooter,
  Link,
  Spinner,
  type ToastIntent,
} from '@fluentui/react-components'

/**
 * Fluent toast bridge.
 *
 * Fluent's toast API is hook-based (`useToastController`), but the app fires
 * toasts from plain functions in containers (`ConfigPanel`, `App`). This module
 * exposes a sonner-shaped `toast` object backed by a module-level controller
 * that `PanoptlyToaster` registers on mount — so callers keep a simple
 * `toast.success('…')` ergonomics while rendering through Fluent.
 *
 * The loading → success/error hand-off (`const id = toast.loading(); … toast
 * .success(msg, { id })`) maps onto Fluent's `dispatchToast`/`updateToast`.
 */

export const TOASTER_ID = 'panoptly-toaster'

type Kind = 'info' | 'success' | 'error' | 'warning' | 'loading'

interface ToastOpts {
  /** Reuse/refer to an existing toast — enables the loading → result update. */
  id?: string
  /** ms before auto-dismiss; -1 keeps it until updated/dismissed. */
  duration?: number
  /** Secondary line under the title. */
  description?: React.ReactNode
  /** Optional footer action (e.g. "Undo") rendered as a link. */
  action?: { label: string; onClick: () => void }
}

type Controller = ReturnType<typeof useToastController>

let controller: Controller | null = null
const dispatched = new Set<string>()
let counter = 0
const nextId = (): string => `pt-${++counter}`

const INTENT: Record<Kind, ToastIntent> = {
  info: 'info',
  success: 'success',
  error: 'error',
  warning: 'warning',
  loading: 'info',
}

// Mirrors sonner's feel: results linger briefly, errors longer, loading persists.
const DEFAULT_TIMEOUT: Record<Kind, number> = {
  info: 3500,
  success: 3500,
  error: 6000,
  warning: 5000,
  loading: -1,
}

function content(
  kind: Kind,
  message: React.ReactNode,
  description?: React.ReactNode,
  action?: { label: string; onClick: () => void },
): React.ReactElement {
  return (
    <Toast>
      <ToastTitle media={kind === 'loading' ? <Spinner size="tiny" /> : undefined}>
        {message}
      </ToastTitle>
      {description ? <ToastBody>{description}</ToastBody> : null}
      {action ? (
        <ToastFooter>
          <Link onClick={action.onClick}>{action.label}</Link>
        </ToastFooter>
      ) : null}
    </Toast>
  )
}

function show(kind: Kind, message: React.ReactNode, opts?: ToastOpts): string {
  const id = opts?.id ?? nextId()
  if (!controller) return id
  const timeout = opts?.duration ?? DEFAULT_TIMEOUT[kind]
  const body = content(kind, message, opts?.description, opts?.action)
  if (opts?.id && dispatched.has(opts.id)) {
    controller.updateToast({ toastId: id, content: body, intent: INTENT[kind], timeout })
  } else {
    dispatched.add(id)
    controller.dispatchToast(body, { toastId: id, intent: INTENT[kind], timeout })
  }
  return id
}

/** sonner-compatible surface: callable for a neutral toast, with intent helpers. */
export const toast = Object.assign(
  (message: React.ReactNode, opts?: ToastOpts): string => show('info', message, opts),
  {
    success: (m: React.ReactNode, o?: ToastOpts): string => show('success', m, o),
    error: (m: React.ReactNode, o?: ToastOpts): string => show('error', m, o),
    warning: (m: React.ReactNode, o?: ToastOpts): string => show('warning', m, o),
    info: (m: React.ReactNode, o?: ToastOpts): string => show('info', m, o),
    loading: (m: React.ReactNode, o?: ToastOpts): string => show('loading', m, o),
    dismiss: (id: string): void => controller?.dismissToast(id),
  },
)

/** Mounts the Fluent toast surface and registers the module-level controller. */
export function PanoptlyToaster(): JSX.Element {
  const ctl = useToastController(TOASTER_ID)
  useEffect(() => {
    controller = ctl
    return () => {
      controller = null
    }
  }, [ctl])
  return (
    <Toaster
      toasterId={TOASTER_ID}
      position="bottom-end"
      offset={{ horizontal: 16, vertical: 16 }}
      pauseOnHover
    />
  )
}
