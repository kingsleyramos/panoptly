import type { ReactNode } from 'react'
import { cx } from './cx'
import s from './controls.module.css'

/**
 * Health colour for a 0..100 meter: green under 60, amber under 85, red above.
 * Matches the design's ProgressMeter auto-colouring (CPU/RAM load reads at a
 * glance). Pass an explicit `color` to override.
 */
export function meterColor(pct: number): string {
  if (pct < 60) return 'var(--status-live)'
  if (pct < 85) return 'var(--status-loading)'
  return 'var(--status-dead)'
}

export interface ProgressMeterProps {
  /** Fill percentage, clamped to 0..100. */
  value: number
  /** Text shown beside/above the bar (e.g. "42%" or "180MB"). */
  display?: ReactNode
  /** Optional caption to the left of the value (e.g. "CPU"). */
  label?: ReactNode
  /** Bar colour; defaults to the health colour for `value`. */
  color?: string
  /** Mark the value + fill as data-novisual (non-deterministic live stats). */
  novisual?: boolean
  className?: string
}

/** Thin labelled progress bar — inspector resource rows, table CPU/RAM cells. */
export function ProgressMeter({
  value,
  display,
  label,
  color,
  novisual,
  className,
}: ProgressMeterProps): JSX.Element {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0))
  const nv = novisual ? '' : undefined
  return (
    <div className={cx(s['meter'], className)}>
      {(label != null || display != null) && (
        <div className={s['meter__head']}>
          {label != null && <span className={s['meter__label']}>{label}</span>}
          {display != null && (
            <span className={s['meter__value']} data-novisual={nv}>
              {display}
            </span>
          )}
        </div>
      )}
      <div className={s['meter__track']}>
        <div
          className={s['meter__fill']}
          data-novisual={nv}
          style={{ width: `${pct}%`, background: color ?? meterColor(pct) }}
        />
      </div>
    </div>
  )
}
