import { cx } from './cx'
import { withVars } from './style'
import styles from './controls.module.css'

export interface SpinnerProps {
  /** Diameter in px. Defaults to 14. */
  size?: number
  className?: string
  'aria-label'?: string
}

export function Spinner({ size, className, 'aria-label': label = 'Loading' }: SpinnerProps): JSX.Element {
  return (
    <span
      role="progressbar"
      aria-label={label}
      className={cx(styles['spinner'], className)}
      style={withVars(undefined, { '--sp-sz': size ? `${size}px` : undefined })}
    />
  )
}
