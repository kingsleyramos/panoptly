import type { ReactNode } from 'react'
import { ChevronDownIcon } from '../../ui/icons'
import { SectionLabel, cx } from '../../ui'
import './workspacerail.css'

/**
 * A collapsible workspace-rail section: a chevron + label header that toggles the
 * body, an optional count badge (shown in both states so a collapsed section still
 * signals it has content), and an optional header action (e.g. Notifications'
 * Clear), which only shows while open. Open state is owned + persisted by the
 * caller so it survives a restart.
 */
export function RailSection({
  title,
  open,
  onToggle,
  count,
  headerAction,
  children,
}: {
  title: string
  open: boolean
  onToggle: () => void
  /** Optional count shown as a subtle badge in the header. */
  count?: number
  /** Rendered at the header's trailing edge while open (e.g. a Clear button). */
  headerAction?: ReactNode
  children: ReactNode
}): JSX.Element {
  return (
    <div className={cx('workspace-rail__section', !open && 'workspace-rail__section--collapsed')}>
      <div className="workspace-rail__section-head">
        <button
          type="button"
          className="workspace-rail__section-toggle"
          aria-expanded={open}
          onClick={onToggle}
        >
          <ChevronDownIcon
            size={12}
            className={cx('workspace-rail__chevron', !open && 'workspace-rail__chevron--closed')}
          />
          <SectionLabel>{title}</SectionLabel>
        </button>
        {count !== undefined && count > 0 && <span className="workspace-rail__section-count">{count}</span>}
        {open && headerAction}
      </div>
      {open && children}
    </div>
  )
}
