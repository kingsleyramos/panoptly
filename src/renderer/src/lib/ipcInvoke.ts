import { toast } from '../toast/Toaster'

/**
 * Wraps a user-initiated IPC invoke so rejections surface as error toasts
 * rather than being silently swallowed. Returns undefined on failure.
 *
 * Usage:
 *   const result = await ipcInvoke(() => window.panoptly.cell.launch(...), 'Launch failed')
 */
export async function ipcInvoke<T>(
  fn: () => Promise<T>,
  userMsg = 'Operation failed',
): Promise<T | undefined> {
  try {
    return await fn()
  } catch (err) {
    toast.error(userMsg, { description: String(err) })
    return undefined
  }
}
