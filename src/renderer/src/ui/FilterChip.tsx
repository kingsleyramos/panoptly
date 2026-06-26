import type { ReactNode } from 'react'
import { cx } from './cx'
import s from './filterchip.module.css'

export interface FilterChipProps {
  children: ReactNode
  /** Clickable chip (e.g. a "try this" example that pre-fills a query). */
  onClick?: () => void
  /** Selected/active styling (accent fill). */
  active?: boolean
  /** Quieter, informational styling (e.g. a "searches across" field label). */
  muted?: boolean
  title?: string
  className?: string
}

/**
 * A small rounded chip — used for filter facets, search-example shortcuts, and
 * "searches across" field hints. Renders as a <button> when `onClick` is given,
 * otherwise as an inert <span>. (Design: FilterChip.)
 */
export function FilterChip({ children, onClick, active, muted, title, className }: FilterChipProps): JSX.Element {
  const cls = cx(s['filter-chip'], active && s['filter-chip__active'], muted && s['filter-chip__muted'], className)
  if (!onClick) {
    return (
      <span className={cls} title={title}>
        {children}
      </span>
    )
  }
  return (
    <button type="button" className={cls} onClick={onClick} title={title}>
      {children}
    </button>
  )
}
