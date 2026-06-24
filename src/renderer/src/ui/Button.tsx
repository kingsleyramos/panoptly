import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import styles from './controls.module.css'

export type ButtonVariant = 'default' | 'primary' | 'subtle' | 'danger'
export type ButtonSize = 'sm' | 'md'

const variantClass: Record<ButtonVariant, string> = {
  default: styles.vDefault,
  primary: styles.vPrimary,
  subtle: styles.vSubtle,
  danger: styles.vDanger,
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  iconLeft?: ReactNode
  iconRight?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', size = 'md', iconLeft, iconRight, className, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(styles.btn, size === 'sm' && styles.sm, variantClass[variant], className)}
      {...rest}
    >
      {iconLeft}
      {children}
      {iconRight}
    </button>
  )
})
