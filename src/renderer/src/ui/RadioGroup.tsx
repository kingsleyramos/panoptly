import * as RRadio from '@radix-ui/react-radio-group'
import { type ReactNode } from 'react'
import { cx } from './cx'
import styles from './forms.module.css'

export interface RadioOption<T extends string> {
  value: T
  label: ReactNode
  id?: string
}

export interface RadioGroupProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: ReadonlyArray<RadioOption<T>>
  className?: string
  'aria-label'?: string
}

export function RadioGroup<T extends string>({
  value,
  onValueChange,
  options,
  className,
  'aria-label': ariaLabel,
}: RadioGroupProps<T>): JSX.Element {
  return (
    <RRadio.Root
      className={cx(styles['radio-group'], className)}
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      aria-label={ariaLabel}
    >
      {options.map((o) => {
        const id = o.id ?? `radio-${o.value}`
        return (
          <label key={o.value} className={styles['radio-group__row']} htmlFor={id}>
            <RRadio.Item className={styles['radio-group__item']} value={o.value} id={id}>
              <RRadio.Indicator className={styles['radio-group__indicator']} />
            </RRadio.Item>
            <span>{o.label}</span>
          </label>
        )
      })}
    </RRadio.Root>
  )
}
