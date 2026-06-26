import * as RSwitch from '@radix-ui/react-switch'
import { cx } from './cx'
import styles from './forms.module.css'

export interface SwitchProps {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  disabled?: boolean
  id?: string
  'aria-label'?: string
  className?: string
}

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  id,
  'aria-label': ariaLabel,
  className,
}: SwitchProps): JSX.Element {
  return (
    <RSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cx(styles['switch'], className)}
    >
      <RSwitch.Thumb className={styles['switch__thumb']} />
    </RSwitch.Root>
  )
}
