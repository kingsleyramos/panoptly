import type { ReactNode } from 'react'
import s from './keyvaluerow.module.css'

export interface KeyValueRowProps {
  /** Row label (left). May include trailing markers (e.g. an override ◆). */
  label: ReactNode
  /** Simple value (right); gets the default monospace value styling. */
  value?: ReactNode
  /** Custom value content (a copy button, dropdown, …); overrides `value`. */
  children?: ReactNode
}

/**
 * One inspector detail row: a dim label on the left and a monospace value on the
 * right (design: KeyValueRow — Network / Proxy / Identity / Session rows). Pass a
 * plain `value`, or `children` for an interactive value (copy button, dropdown).
 */
export function KeyValueRow({ label, value, children }: KeyValueRowProps): JSX.Element {
  return (
    <div className={s['key-value-row']}>
      <span className={s['key-value-row__key']}>{label}</span>
      <span className={s['key-value-row__val']}>{children ?? value}</span>
    </div>
  )
}
