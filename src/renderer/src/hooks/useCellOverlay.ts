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
