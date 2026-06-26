import type { ReactNode } from 'react'
import { cx } from './cx'
import s from './sectionlabel.module.css'

export interface SectionLabelProps {
  children: ReactNode
  className?: string
}

/**
 * The uppercased micro-label that heads every rail group, inspector section, and
 * modal subsection (design: SectionLabel — 9.5px / 700, faint, lightly tracked).
 * Just the label type token; the surrounding head/layout stays with the caller.
 */
export function SectionLabel({ children, className }: SectionLabelProps): JSX.Element {
  return <span className={cx(s['section-label'], className)}>{children}</span>
}
