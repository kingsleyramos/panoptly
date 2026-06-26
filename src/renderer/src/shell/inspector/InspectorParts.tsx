import { useState, useEffect, type ReactNode } from 'react'
import { ChevronDownIcon, ChevronRightIcon, EnterIcon } from '../../ui/icons'
import { IconButton, SectionLabel, Tooltip, cx } from '../../ui'
import { normalizeUrl } from '../../lib/launchPlan'
import { cellName } from '../../lib/cellName'
import s from './inspector.module.css'

/** The inspector panel frame: the outer `inspector` container (with the stable
 *  `data-testid`) + the "Inspector" header with its collapse control. Every view
 *  renders its body inside this. */
export function InspectorFrame({ onCollapse, children }: { onCollapse: () => void; children: ReactNode }): JSX.Element {
  return (
    <div className={s['inspector']} data-testid="inspector">
      <div className={s['inspector__header']}>
        <span className={s['inspector__header-title']}>Inspector</span>
        <IconButton size="sm" aria-label="Collapse inspector" onClick={onCollapse}>
          <ChevronRightIcon size={16} />
        </IconButton>
      </div>
      {children}
    </div>
  )
}

/** Collapsed-inspector strip: a 26px rail carrying the expand chevron. */
export function InspectorReopenButton({ onClick }: { onClick: () => void }): JSX.Element {
  return (
    <div className={s['inspector__collapsed-strip']}>
      <button className={s['inspector__collapsed-expand']} onClick={onClick} aria-label="Open inspector">
        <ChevronRightIcon size={16} className={s['inspector__flip-icon']} />
      </button>
    </div>
  )
}

/**
 * LIVE PAGE — the cell's current URL as an editable field (Enter, or the ↵
 * button, loads it into the live cell) with the page title beneath it. The
 * draft re-syncs whenever the cell navigates or the selected cell changes.
 */
export function LivePage({ slotIndex, url, title, placeholderMode }: { slotIndex: number; url: string; title?: string; placeholderMode?: boolean }): JSX.Element {
  const [draft, setDraft] = useState(url)
  useEffect(() => setDraft(url), [url])
  const next = draft.trim()
  const dirty = next !== '' && next !== url
  const submit = (): void => {
    if (!dirty) return
    // Prepend https:// to a schemeless host (else main's http(s)-only sanitizer
    // drops it and nothing loads). A placeholder has no browser: setting its URL
    // launches it; a live cell just navigates.
    const target = normalizeUrl(next)
    if (!target) return
    if (placeholderMode) void window.panoptly.cell.setPlaceholder({ slotIndex, url: target })
    else void window.panoptly.cell.loadUrl(slotIndex, target)
  }
  return (
    <>
      <div className={s['inspector__live-page-row']}>
        <input
          className={s['inspector__live-page-url']}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            } else if (e.key === 'Escape') {
              setDraft(url)
              ;(e.target as HTMLInputElement).blur()
            }
          }}
          spellCheck={false}
          placeholder={placeholderMode ? 'No URL — click to set one' : 'Enter a URL…'}
          aria-label="Live page URL (press Enter to load)"
        />
        <Tooltip content="Load URL (Enter)">
          <button
            type="button"
            className={cx(s['inspector__live-page-go'], dirty && s['inspector__live-page-go--active'])}
            aria-label="Load URL"
            disabled={!dirty}
            onClick={submit}
          >
            <EnterIcon size={13} />
          </button>
        </Tooltip>
      </div>
      {title && title !== url && <div className={s['inspector__live-page-title']}>{title}</div>}
    </>
  )
}

/** A collapsible inspector accordion section: a SectionLabel header with a
 *  rotating chevron and an optional accent action button. */
export function Section({
  label,
  action,
  defaultOpen = true,
  children,
}: {
  label: string
  action?: { label: string; onClick: () => void }
  defaultOpen?: boolean
  children: ReactNode
}): JSX.Element {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className={s['inspector__accordion']}>
      <div className={s['inspector__accordion-head']}>
        <button type="button" className={s['inspector__accordion-toggle']} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ChevronDownIcon size={12} className={cx(s['inspector__chevron'], !open && s['inspector__chevron--closed'])} />
          <SectionLabel>{label}</SectionLabel>
        </button>
        {action && (
          <button type="button" className={s['inspector__accordion-action']} onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
      {open && <div className={s['inspector__accordion-body']}>{children}</div>}
    </div>
  )
}

/** Inline-editable cell name for a no-URL placeholder. Press Enter or blur to commit. */
export function EditableName({ slotIndex, label, mode }: { slotIndex: number; label?: string; mode?: 'number' | 'dash' }): JSX.Element {
  const display = cellName(slotIndex, label, mode)
  const [draft, setDraft] = useState(label ?? '')
  useEffect(() => setDraft(label ?? ''), [label])
  const commit = (): void => {
    const v = draft.trim()
    if (v !== (label ?? '')) void window.panoptly.cell.setLabel(slotIndex, v)
  }
  return (
    <input
      className={s['inspector__name-input']}
      value={draft}
      placeholder={display}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); (e.target as HTMLInputElement).blur() }
        else if (e.key === 'Escape') { setDraft(label ?? ''); (e.target as HTMLInputElement).blur() }
      }}
      aria-label="Cell name (press Enter to rename)"
      spellCheck={false}
    />
  )
}
