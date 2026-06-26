import * as RTooltip from '@radix-ui/react-tooltip'
import { type ReactNode } from 'react'
import { cx } from './cx'
import styles from './overlays.module.css'

/** Mount once near the app root so all tooltips share timing. */
export function TooltipProvider({ children }: { children: ReactNode }): JSX.Element {
  return (
    <RTooltip.Provider delayDuration={400} skipDelayDuration={300}>
      {children}
    </RTooltip.Provider>
  )
}

export interface TooltipProps {
  content: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  className?: string
}

export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  className,
}: TooltipProps): JSX.Element {
  // Self-provide so a Tooltip works anywhere without a separate root provider
  // (Radix Tooltip.Root throws otherwise). Nesting under TooltipProvider is fine.
  return (
    <RTooltip.Provider delayDuration={400} skipDelayDuration={300}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content className={cx(styles['tooltip'], className)} side={side} align={align} sideOffset={6}>
            {content}
            <RTooltip.Arrow className={styles['tooltip__arrow']} />
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  )
}
