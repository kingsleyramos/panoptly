import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import styles from './controls.module.css'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required — icon-only buttons must carry an accessible label. */
  'aria-label': string
  size?: 'sm' | 'md'
  /** 'subtle' (default, ghost), 'primary' (accent fill, for split buttons), or
   *  'bordered' (1px border + button fill — table actions, inspector nav). */
  variant?: 'subtle' | 'primary' | 'bordered'
  /** Highlighted (toggled-on) state, e.g. an active mute. */
  active?: boolean
  /** Destructive (red) treatment, e.g. a Close action. Pairs with 'bordered'. */
  danger?: boolean
  children: ReactNode
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { size = 'md', variant = 'subtle', active, danger, className, children, type = 'button', ...rest },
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
        variant === 'bordered' && styles['icon-button--bordered'],
        active && styles['icon-button--active'],
        danger && styles['icon-button--danger'],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
})
