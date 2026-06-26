import * as RCheckbox from '@radix-ui/react-checkbox'
import { CheckIcon, MinusIcon } from './icons'
import { cx } from './cx'
import styles from './forms.module.css'

export interface CheckboxProps {
  checked: boolean | 'indeterminate'
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  id?: string
  'aria-label'?: string
  className?: string
}

export function Checkbox({
  checked,
  onCheckedChange,
  disabled,
  id,
  'aria-label': ariaLabel,
  className,
}: CheckboxProps): JSX.Element {
  return (
    <RCheckbox.Root
      id={id}
      checked={checked}
      onCheckedChange={(c) => onCheckedChange(c === true)}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cx(styles['checkbox'], className)}
    >
      <RCheckbox.Indicator className={styles['checkbox__indicator']}>
        {checked === 'indeterminate' ? <MinusIcon size={12} strokeWidth={3} /> : <CheckIcon size={12} strokeWidth={3} />}
      </RCheckbox.Indicator>
    </RCheckbox.Root>
  )
}
