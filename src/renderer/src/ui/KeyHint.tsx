import type { ReactNode } from 'react'
import { cx } from './cx'
import s from './keyhint.module.css'

export interface KeyHintProps {
  /** The key glyph(s), e.g. "↵" or "esc". */
  keys: string
  /** What the key does, e.g. "filter grid". */
  children: ReactNode
  className?: string
}

/** A keyboard affordance: a <kbd> glyph followed by a short label describing what the key does. */
export function KeyHint({ keys, children, className }: KeyHintProps): JSX.Element {
  return (
    <span className={cx(s['key-hint'], className)}>
      <kbd className={s['key-hint__kbd']}>{keys}</kbd>
      <span className={s['key-hint__label']}>{children}</span>
    </span>
  )
}
