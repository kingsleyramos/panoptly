import * as RPopover from '@radix-ui/react-popover'
import { type ReactNode } from 'react'
import { cx } from './cx'
import { useOverlayChrome } from '../hooks/useCellOverlay'
import styles from './overlays.module.css'

export interface PopoverProps {
  /** Trigger element — rendered with `asChild`, so pass a single focusable node. */
  trigger: ReactNode
  children: ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  className?: string
}

export function Popover({
  trigger,
  children,
  open,
  onOpenChange,
  side = 'bottom',
  align = 'start',
  className,
}: PopoverProps): JSX.Element {
  // Hide the native cell views while open (they'd occlude the popover).
  const handleOpenChange = useOverlayChrome(onOpenChange)
  return (
    <RPopover.Root open={open} onOpenChange={handleOpenChange}>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          className={cx(styles['popover'], className)}
          side={side}
          align={align}
          sideOffset={6}
          collisionPadding={8}
        >
          {children}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  )
}
