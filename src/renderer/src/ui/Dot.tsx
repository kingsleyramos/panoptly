import { type HTMLAttributes } from 'react'
import { cx } from './cx'
import { withVars } from './style'
import styles from './controls.module.css'

export interface DotProps extends HTMLAttributes<HTMLSpanElement> {
  /** Fill colour (any CSS value). Defaults to --dim. */
  color?: string
  /** Diameter in px. Defaults to 7. */
  size?: number
  /** Gentle opacity pulse, for loading/verifying states. */
  pulse?: boolean
}

export function Dot({ color, size, pulse, className, style, ...rest }: DotProps): JSX.Element {
  return (
    <span
      className={cx(styles['dot'], pulse && styles['dot--pulse'], className)}
      style={withVars(style, { '--dot-c': color, '--dot-sz': size ? `${size}px` : undefined })}
      {...rest}
    />
  )
}
