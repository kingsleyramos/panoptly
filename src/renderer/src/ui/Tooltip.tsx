import * as RTooltip from '@radix-ui/react-tooltip'
import { isValidElement, type ReactNode } from 'react'
import { cx } from './cx'
import './overlays.css'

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
  // Radix tooltips never fire on a disabled trigger (no pointer/focus events
  // reach it) — exactly the case where a tooltip is most useful ("why can't I
  // click this?"). Wrap a disabled child in a span so hover/focus still lands
  // somewhere (COMP-03); every other child renders as the trigger directly.
  //
  // Trigger MUST stay asChild in BOTH cases: with asChild=false Radix renders
  // its own native <button>, which (a) nests a button inside our button and
  // (b) picks up Chromium's default grey/beveled button chrome — the disabled
  // control then looks unstyled. So the span itself becomes the asChild trigger.
  const disabled = isValidElement<{ disabled?: boolean }>(children) && !!children.props.disabled
  const trigger = disabled ? <span className="tooltip__disabled-wrap">{children}</span> : children
  // Self-provide so a Tooltip works anywhere without a separate root provider
  // (Radix Tooltip.Root throws otherwise). Nesting under TooltipProvider is fine.
  return (
    <RTooltip.Provider delayDuration={400} skipDelayDuration={300}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{trigger}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content className={cx('tooltip', className)} side={side} align={align} sideOffset={6}>
            {content}
            <RTooltip.Arrow className="tooltip__arrow" />
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  )
}
