import { forwardRef, type TextareaHTMLAttributes } from 'react'
import { cx } from './cx'
import './forms.css'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Use the monospace data typeface (proxy / URL lists). */
  mono?: boolean
  invalid?: boolean
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { mono, invalid, className, ...rest },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cx('textarea', mono && 'form-control--mono', invalid && 'form-control--invalid', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  )
})
