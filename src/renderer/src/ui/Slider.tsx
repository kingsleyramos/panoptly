import * as RSlider from '@radix-ui/react-slider'
import { cx } from './cx'
import styles from './forms.module.css'

export interface SliderProps {
  value: number
  onValueChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

/** Single-thumb slider (concurrency, RAM budget, inter-launch delay, …). */
export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  className,
  'aria-label': ariaLabel,
}: SliderProps): JSX.Element {
  return (
    <RSlider.Root
      className={cx(styles.sliderRoot, className)}
      value={[value]}
      onValueChange={(v) => onValueChange(v[0])}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
    >
      <RSlider.Track className={styles.sliderTrack}>
        <RSlider.Range className={styles.sliderRange} />
      </RSlider.Track>
      <RSlider.Thumb className={styles.sliderThumb} aria-label={ariaLabel} />
    </RSlider.Root>
  )
}
