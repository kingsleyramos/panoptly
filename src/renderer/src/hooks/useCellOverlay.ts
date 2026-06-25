import { useCallback, useEffect } from 'react'

/**
 * Returns an onOpenChange handler for Radix Popover / DropdownMenu.
 * When the menu opens, all WebContentsViews are temporarily removed from the
 * window so React UI renders above them. When it closes they are restored.
 *
 * Usage:
 *   const handleOpenChange = useCellOverlay()
 *   <Popover onOpenChange={handleOpenChange}>
 */
export function useCellOverlay(onOpen?: () => void): (open: boolean) => void {
  return (open: boolean): void => {
    if (open) {
      window.panoptly.hideCells()
      onOpen?.()
    } else {
      window.panoptly.showCells()
    }
  }
}

/**
 * Compose with a Radix `onOpenChange` so opening ANY overlay (dropdown menu /
 * popover / select) hides the native cell views — which composite ABOVE the DOM
 * and would otherwise occlude it — and closing restores them. Built into the
 * overlay primitives so every caller gets it for free. `hideCells` / `showCells`
 * are ref-counted in the main process, so nested/overlapping overlays are safe.
 * For trigger-driven overlays whose `onOpenChange` fires on user open/close.
 */
export function useOverlayChrome(
  onOpenChange?: (open: boolean) => void,
): (open: boolean) => void {
  return useCallback(
    (open: boolean): void => {
      if (open) void window.panoptly?.hideCells?.()
      else void window.panoptly?.showCells?.()
      onOpenChange?.(open)
    },
    [onOpenChange],
  )
}

/**
 * Hide the native cell views while a CONTROLLED overlay's `open` is true — for a
 * programmatically-opened Dialog whose `onOpenChange` doesn't fire on the open
 * (Radix only fires it on user interaction). Restores them on close/unmount.
 */
export function useHideCellsWhileOpen(open: boolean): void {
  useEffect(() => {
    if (!open) return
    void window.panoptly?.hideCells?.()
    return () => void window.panoptly?.showCells?.()
  }, [open])
}
