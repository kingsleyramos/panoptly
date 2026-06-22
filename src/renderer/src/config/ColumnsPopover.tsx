import * as React from 'react'
import {
  makeStyles,
  tokens,
  Button,
  Checkbox,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Text,
} from '@fluentui/react-components'
import { Column20Regular, ReOrderDotsVertical16Regular, LockClosed16Regular } from '@fluentui/react-icons'
import type { TableColumnPrefs } from '../lib/uiState'
import { TABLE_COLUMNS, OPTIONAL_IDS, defaultTableColumnPrefs, type ColId } from './tableColumns'

/**
 * One discoverable home for the proxy table's columns — show/hide AND reorder in a
 * single popover (Airtable/Linear-style), instead of show/hide in a View submenu +
 * reorder by dragging the headers (which users find only by accident). `#` and
 * `Actions` are pinned; the rest drag to reorder and toggle to show/hide.
 */
const useStyles = makeStyles({
  surface: { width: '260px', padding: tokens.spacingVerticalS },
  head: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: tokens.spacingVerticalXS,
    marginBottom: tokens.spacingVerticalXXS,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalXS}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  rowDrag: { cursor: 'grab' },
  rowOver: { boxShadow: `inset 0 2px 0 0 ${tokens.colorBrandStroke1}` },
  pinned: { opacity: 0.6 },
  grip: { color: tokens.colorNeutralForeground3, cursor: 'grab', flexShrink: 0 },
  lock: { color: tokens.colorNeutralForeground3, flexShrink: 0 },
  label: { flex: 1, fontSize: tokens.fontSizeBase200 },
  tag: { fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground3 },
})

export function ColumnsPopover({
  prefs,
  onChange,
  onOpenChange,
}: {
  prefs: TableColumnPrefs
  onChange: React.Dispatch<React.SetStateAction<TableColumnPrefs>>
  /** Fires so the native cell views can hide while the popover is open. */
  onOpenChange?: (open: boolean) => void
}): JSX.Element {
  const styles = useStyles()
  const [dragId, setDragId] = React.useState<ColId | null>(null)
  const [overId, setOverId] = React.useState<ColId | null>(null)

  // Apply the saved order to the optional columns; missing ids keep their default order.
  const ordered: ColId[] = React.useMemo(() => {
    const saved = (prefs.order ?? []).filter((id): id is ColId => OPTIONAL_IDS.includes(id as ColId))
    return [...saved, ...OPTIONAL_IDS.filter((id) => !saved.includes(id))]
  }, [prefs.order])

  const labelOf = (id: ColId): string => TABLE_COLUMNS.find((c) => c.id === id)?.label ?? id
  const isHidden = (id: ColId): boolean => prefs.hidden.includes(id)
  const toggle = (id: ColId): void =>
    onChange((p) => ({
      ...p,
      hidden: isHidden(id) ? p.hidden.filter((h) => h !== id) : [...p.hidden, id],
    }))
  const reorder = (drag: ColId, target: ColId): void => {
    if (drag === target) return
    const next = ordered.filter((id) => id !== drag)
    const ti = next.indexOf(target)
    if (ti < 0) return
    next.splice(ti, 0, drag)
    onChange((p) => ({ ...p, order: next }))
  }

  const optionalRow = (id: ColId): JSX.Element => (
    <div
      key={id}
      className={`${styles.row} ${styles.rowDrag} ${overId === id ? styles.rowOver : ''}`}
      draggable
      onDragStart={() => setDragId(id)}
      onDragOver={(e) => { e.preventDefault(); setOverId(id) }}
      onDragLeave={() => setOverId((o) => (o === id ? null : o))}
      onDrop={(e) => { e.preventDefault(); if (dragId) reorder(dragId, id); setDragId(null); setOverId(null) }}
      onDragEnd={() => { setDragId(null); setOverId(null) }}
    >
      <ReOrderDotsVertical16Regular className={styles.grip} aria-hidden />
      <Checkbox
        checked={!isHidden(id)}
        onChange={() => toggle(id)}
        aria-label={`Show ${labelOf(id)} column`}
      />
      <Text className={styles.label}>{labelOf(id)}</Text>
    </div>
  )

  return (
    <Popover withArrow onOpenChange={(_e, d) => onOpenChange?.(d.open)}>
      <PopoverTrigger disableButtonEnhancement>
        <Button size="small" appearance="subtle" icon={<Column20Regular />}>Columns</Button>
      </PopoverTrigger>
      <PopoverSurface className={styles.surface}>
        <div className={styles.head}>
          <Text weight="semibold" size={200}>Columns</Text>
          <Button size="small" appearance="subtle" onClick={() => onChange(defaultTableColumnPrefs())}>Reset</Button>
        </div>
        {/* '#' pinned first */}
        <div className={`${styles.row} ${styles.pinned}`}>
          <LockClosed16Regular className={styles.lock} aria-hidden />
          <Text className={styles.label}>#</Text>
          <Text className={styles.tag}>pinned</Text>
        </div>
        {ordered.map(optionalRow)}
        {/* 'Actions' pinned last */}
        <div className={`${styles.row} ${styles.pinned}`}>
          <LockClosed16Regular className={styles.lock} aria-hidden />
          <Text className={styles.label}>Actions</Text>
          <Text className={styles.tag}>pinned</Text>
        </div>
      </PopoverSurface>
    </Popover>
  )
}
