import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import styles from './controls.module.css'

export type ButtonVariant = 'default' | 'primary' | 'subtle' | 'danger'
export type ButtonSize = 'sm' | 'md'

const variantClass: Record<ButtonVariant, string> = {
  default: styles['button--default'],
  primary: styles['button--primary'],
  subtle: styles['button--subtle'],
  danger: styles['button--danger'],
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
      className={cx(styles['button'], size === 'sm' && styles['button--sm'], variantClass[variant], className)}
      {...rest}
    >
      {iconLeft}
      {children}
      {iconRight}
    </button>
  )
})
