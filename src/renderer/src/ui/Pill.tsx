import { forwardRef, type HTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import { withVars } from './style'
import styles from './controls.module.css'

export type PillVariant = 'solid' | 'outline' | 'soft'

const variantClass: Record<PillVariant, string> = {
  solid: styles['pill--solid'],
  outline: styles['pill--outline'],
  soft: styles['pill--soft'],
}

export interface PillProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: PillVariant
  /** Base colour (any CSS value). Defaults to the accent. Solid pills should
      use an AA-safe fill (e.g. var(--accent-strong)) since text is white. */
  color?: string
  children: ReactNode
}

export const Pill = forwardRef<HTMLSpanElement, PillProps>(function Pill(
  { variant = 'soft', color, className, style, children, ...rest },
  ref,
) {
  return (
    <span
      ref={ref}
      className={cx(styles['pill'], variantClass[variant], className)}
      style={color ? withVars(style, { '--pill-c': color }) : style}
      {...rest}
    >
      {children}
    </span>
  )
})
