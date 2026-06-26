import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import styles from './controls.module.css'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required — icon-only buttons must carry an accessible label. */
  'aria-label': string
  size?: 'sm' | 'md'
  /** 'subtle' (default, ghost) or 'primary' (accent fill, for split buttons). */
  variant?: 'subtle' | 'primary'
  /** Highlighted (toggled-on) state, e.g. an active mute. */
  active?: boolean
  children: ReactNode
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { size = 'md', variant = 'subtle', active, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        styles['icon-button'],
        size === 'sm' && styles['icon-button--sm'],
        variant === 'primary' && styles['icon-button--primary'],
        active && styles['icon-button--active'],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})
