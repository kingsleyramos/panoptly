import * as ToggleGroup from '@radix-ui/react-toggle-group'
import { type ReactNode } from 'react'
import { cx } from './cx'
import styles from './controls.module.css'

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
  'aria-label'?: string
  /** Optional stable hook for tests on a specific segment. */
  testid?: string
}

export interface SegmentedControlProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: ReadonlyArray<SegmentOption<T>>
  className?: string
  'aria-label'?: string
}

/** Single-select segmented control (Grid|Table, Dark|Light, density, …). */
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  className,
  'aria-label': ariaLabel,
}: SegmentedControlProps<T>): JSX.Element {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      // Radix emits '' when the active item is re-clicked; ignore it so the
      // control always keeps a selection.
      onValueChange={(v) => v && onValueChange(v as T)}
      className={cx(styles['segmented'], className)}
      aria-label={ariaLabel}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className={styles['segmented__item']}
          aria-label={o['aria-label']}
          data-testid={o.testid}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  )
}
