import * as RSelect from '@radix-ui/react-select'
import { CheckIcon, ChevronDownIcon } from './icons'
import { type ReactNode } from 'react'
import { cx } from './cx'
import { useOverlayChrome } from '../hooks/useCellOverlay'
import styles from './forms.module.css'

export interface SelectOption<T extends string> {
  value: T
  label: ReactNode
}

export interface SelectProps<T extends string> {
  value: T
  onValueChange: (value: T) => void
  options: ReadonlyArray<SelectOption<T>>
  placeholder?: string
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

/** Token-styled dropdown select built on Radix Select (portaled, keyboard-accessible). */
export function Select<T extends string>({
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  className,
  'aria-label': ariaLabel,
}: SelectProps<T>): JSX.Element {
  // Hide the native cell views while the dropdown is open (it'd be occluded).
  const onOpenChange = useOverlayChrome()
  return (
    <RSelect.Root value={value} onValueChange={(v) => onValueChange(v as T)} onOpenChange={onOpenChange} disabled={disabled}>
      <RSelect.Trigger className={cx(styles['select__trigger'], className)} aria-label={ariaLabel}>
        <RSelect.Value placeholder={placeholder} />
        <RSelect.Icon className={styles['select__icon']}>
          <ChevronDownIcon size={15} />
        </RSelect.Icon>
      </RSelect.Trigger>
      <RSelect.Portal>
        <RSelect.Content className={styles['select__content']} position="popper" sideOffset={4}>
          <RSelect.Viewport>
            {options.map((o) => (
              <RSelect.Item key={o.value} value={o.value} className={styles['select__item']}>
                <RSelect.ItemIndicator className={styles['select__item-indicator']}>
                  <CheckIcon size={14} />
                </RSelect.ItemIndicator>
                <RSelect.ItemText>{o.label}</RSelect.ItemText>
              </RSelect.Item>
            ))}
          </RSelect.Viewport>
        </RSelect.Content>
      </RSelect.Portal>
    </RSelect.Root>
  )
}
