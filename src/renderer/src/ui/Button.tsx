import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cx } from './cx'
import './controls.css'

export type ButtonVariant = 'default' | 'primary' | 'subtle' | 'danger'
export type ButtonSize = 'sm' | 'md'

const variantClass: Record<ButtonVariant, string> = {
  default: 'button--default',
  primary: 'button--primary',
  subtle: 'button--subtle',
  danger: 'button--danger',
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
      className={cx('button', size === 'sm' && 'button--sm', variantClass[variant], className)}
      {...rest}
    >
      {iconLeft}
      {children}
      {iconRight}
    </button>
  )
})
