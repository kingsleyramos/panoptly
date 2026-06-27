import { forwardRef, type InputHTMLAttributes } from 'react'
import { cx } from './cx'
import './forms.css'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Use the monospace data typeface (proxies, IPs, URLs). */
  mono?: boolean
  invalid?: boolean
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { mono, invalid, className, ...rest },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cx('input', mono && 'form-control--mono', invalid && 'form-control--invalid', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  )
})
