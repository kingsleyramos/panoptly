import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import {
  makeStyles,
  mergeClasses,
  tokens,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  MessageBarActions,
  OverlayDrawer,
  DrawerHeader,
  DrawerHeaderTitle,
  DrawerBody,
  Table,
  TableHeader,
  TableHeaderCell,
  TableRow,
  TableBody,
  TableCell,
  TableCellLayout,
  Badge,
  Button,
  Checkbox,
  Text,
  Tooltip,
} from '@fluentui/react-components'
import {
  Dismiss24Regular,
  ArrowSync16Regular,
  Delete16Regular,
  Archive20Regular,
  Settings20Regular,
} from '@fluentui/react-icons'
import { toast } from './toast/Toaster'
import { shortPartition } from './lib/parked'
import type { ParkedCellInfo } from '../../shared/types'

/** Grace period before a parked-cell Discard actually fires — the undo window. */
const DESTROY_UNDO_MS = 6000

interface Props {
  cells: ParkedCellInfo[]
  totalSlots: number
  occupiedSlots: Set<number>
  /** C22 — deep-link to Settings ▸ Performance (the memory governor section). */
  onOpenMemorySettings?: () => void
}

const useStyles = makeStyles({
  dock: {
    position: 'fixed',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalM}`,
    backgroundColor: tokens.colorNeutralBackground2,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  drawer: { height: '46vh' },
  tableWrap: { overflowY: 'auto' },
  mono: { fontFamily: tokens.fontFamilyMonospace },
  muted: { color: tokens.colorNeutralForeground3 },
  truncate: {
    maxWidth: '320px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // N24 — bulk-action bar above the table.
  bulkBar: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    paddingBottom: tokens.spacingVerticalS,
    marginBottom: tokens.spacingVerticalXS,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  bulkSpacer: { flex: 1 },
  selectCell: { width: '36px' },
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS, justifyContent: 'flex-end', alignItems: 'center' },
  // N9 — Discard discards a preserved session: red foreground/icon marks it as
  // destructive, set apart from the neutral Restore by a divider.
  danger: { color: tokens.colorPaletteRedForeground1 },
  discardSep: {
    marginLeft: tokens.spacingHorizontalXS,
    paddingLeft: tokens.spacingHorizontalS,
    borderLeft: `1px solid ${tokens.colorNeutralStroke2}`,
  },
})

/**
 * Parked-cell management. Shrinking the grid suspends excess cells; this dock
 * surfaces them. The actual list lives in an OverlayDrawer — opening it hides
 * the native cell views (which otherwise float above all DOM), so the table is
 * fully visible and interactive.
 */
export default function ParkedTray({
  cells,
  totalSlots,
  occupiedSlots,
  onOpenMemorySettings,
}: Props): JSX.Element | null {
  const styles = useStyles()
  const [open, setOpen] = useState(false)
  // N24 — multi-select for bulk actions (by partition id).
  const [selected, setSelected] = useState<Set<string>>(new Set())
  // #28 — Discard is deferred by an undo window instead of firing immediately.
  // Track the pending timer per partition so Undo can cancel it; guard against
  // a double-click starting two timers for the same cell.
  const destroyTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  // Cancel every pending discard on unmount (don't fire after we're gone).
  useEffect(() => {
    const timers = destroyTimers.current
    return () => {
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
    }
  }, [])

  // N9 — deferred discard for one or many cells: one undo toast covers the whole
  // batch (Undo cancels every pending timer), so a bulk "Discard all" can't spam.
  const scheduleDiscard = (toDiscard: ParkedCellInfo[]): void => {
    const fresh = toDiscard.filter((c) => !destroyTimers.current.has(c.partition))
    if (fresh.length === 0) return
    const partitions = fresh.map((c) => {
      const id = setTimeout(() => {
        destroyTimers.current.delete(c.partition)
        window.panoptly.parked.destroy(c.partition)
      }, DESTROY_UNDO_MS)
      destroyTimers.current.set(c.partition, id)
      return c.partition
    })
    const label =
      fresh.length === 1
        ? `Discarding parked cell ${fresh[0].originalSlotIndex + 1}…`
        : `Discarding ${fresh.length} parked cells…`
    toast.warning(label, {
      duration: DESTROY_UNDO_MS,
      action: {
        label: 'Undo',
        onClick: () => {
          partitions.forEach((p) => {
            const t = destroyTimers.current.get(p)
            if (t) {
              clearTimeout(t)
              destroyTimers.current.delete(p)
            }
          })
        },
      },
    })
    setSelected(new Set())
  }

  // Hide native cell views while the drawer is open so it isn't occluded.
  useEffect(() => {
    if (!open) return
    void window.panoptly.hideCells()
    return () => {
      void window.panoptly.showCells()
    }
  }, [open])

  // Nothing parked → close any open drawer, drop the selection, render nothing.
  useEffect(() => {
    if (cells.length === 0 && open) setOpen(false)
  }, [cells.length, open])
  // Prune stale selections as cells leave the tray.
  useEffect(() => {
    setSelected((prev) => {
      const live = new Set(cells.map((c) => c.partition))
      const next = new Set([...prev].filter((p) => live.has(p)))
      return next.size === prev.size ? prev : next
    })
  }, [cells])

  // N24 — restore a batch in one pass, claiming slots locally so two cells never
  // race for the same empty slot (the renderer's occupiedSlots is stale mid-loop).
  const restoreMany = (toRestore: ParkedCellInfo[]): void => {
    const claimed = new Set(occupiedSlots)
    const firstFree = (): number | null => {
      for (let i = 0; i < totalSlots; i++) if (!claimed.has(i)) return i
      return null
    }
    for (const cell of toRestore) {
      const target = !claimed.has(cell.originalSlotIndex) ? cell.originalSlotIndex : firstFree()
      if (target === null) {
        toast.error('No empty slot available — grow the grid or close a cell first')
        break
      }
      claimed.add(target)
      window.panoptly.parked.remount(cell.partition, target)
    }
    setSelected(new Set())
  }

  if (cells.length === 0) return null

  const count = cells.length
  const selectedCells = cells.filter((c) => selected.has(c.partition))
  // Bulk actions operate on the selection when there is one, else on everything.
  const scope = selectedCells.length > 0 ? selectedCells : cells
  const allChecked = selected.size > 0 && selected.size === cells.length
  const someChecked = selected.size > 0 && selected.size < cells.length
  const toggleAll = (checked: boolean): void =>
    setSelected(checked ? new Set(cells.map((c) => c.partition)) : new Set())
  const toggleRow = (partition: string, checked: boolean): void =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) next.add(partition)
      else next.delete(partition)
      return next
    })

  return (
    <>
      <div className={styles.dock}>
        <MessageBar intent="info" layout="singleline">
          <MessageBarBody>
            <MessageBarTitle>
              {count} parked cell{count !== 1 ? 's' : ''}
            </MessageBarTitle>
            <Text size={200} className={styles.muted}>
              {' '}
              session preserved · dormant
            </Text>
          </MessageBarBody>
          <MessageBarActions>
            {/* C22 — deep-link to the memory-governor settings (cells may be here
                because the governor auto-parked them under memory pressure). */}
            {onOpenMemorySettings && (
              <Tooltip content="Memory governor settings" relationship="label">
                <Button
                  size="small"
                  appearance="subtle"
                  icon={<Settings20Regular />}
                  aria-label="Memory governor settings"
                  onClick={onOpenMemorySettings}
                />
              </Tooltip>
            )}
            <Button
              size="small"
              appearance="primary"
              icon={<Archive20Regular />}
              onClick={() => setOpen(true)}
            >
              Manage
            </Button>
          </MessageBarActions>
        </MessageBar>
      </div>

      <OverlayDrawer
        position="bottom"
        open={open}
        onOpenChange={(_e, d) => setOpen(d.open)}
        className={styles.drawer}
      >
        <DrawerHeader>
          <DrawerHeaderTitle
            action={
              <Button
                appearance="subtle"
                aria-label="Close"
                icon={<Dismiss24Regular />}
                onClick={() => setOpen(false)}
              />
            }
          >
            Parked cells ({count})
          </DrawerHeaderTitle>
        </DrawerHeader>
        <DrawerBody className={styles.tableWrap}>
          {/* N24 — bulk-action bar. With a selection the actions target it
              ("Restore (N)" / "Discard (N)"); with none, they target all. */}
          <div className={styles.bulkBar}>
            <Text size={200} className={styles.muted}>
              {selected.size > 0 ? `${selected.size} selected` : `${count} parked`}
            </Text>
            <div className={styles.bulkSpacer} />
            <Button
              size="small"
              appearance="secondary"
              icon={<ArrowSync16Regular />}
              onClick={() => restoreMany(scope)}
            >
              {selected.size > 0 ? `Restore (${selected.size})` : 'Restore all'}
            </Button>
            <Button
              size="small"
              appearance="subtle"
              className={styles.danger}
              icon={<Delete16Regular />}
              onClick={() => scheduleDiscard(scope)}
            >
              {selected.size > 0 ? `Discard (${selected.size})` : 'Discard all'}
            </Button>
          </div>
          <Table size="small" aria-label="Parked cells">
            <TableHeader>
              <TableRow>
                <TableHeaderCell className={styles.selectCell}>
                  <Checkbox
                    aria-label="Select all parked cells"
                    checked={someChecked ? 'mixed' : allChecked}
                    onChange={(_e, d) => toggleAll(d.checked === true)}
                  />
                </TableHeaderCell>
                <TableHeaderCell>Slot</TableHeaderCell>
                <TableHeaderCell>Profile</TableHeaderCell>
                <TableHeaderCell>Last URL</TableHeaderCell>
                <TableHeaderCell>Session</TableHeaderCell>
                <TableHeaderCell />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cells.map((cell) => (
                <TableRow key={cell.partition}>
                  <TableCell className={styles.selectCell}>
                    <Checkbox
                      aria-label={`Select parked cell ${cell.originalSlotIndex + 1}`}
                      checked={selected.has(cell.partition)}
                      onChange={(_e, d) => toggleRow(cell.partition, d.checked === true)}
                    />
                  </TableCell>
                  {/* #12 — 1-based slot number to match the grid + config table. */}
                  <TableCell className={styles.mono}>{cell.originalSlotIndex + 1}</TableCell>
                  <TableCell>
                    {/* #28 — compact partition id; full value on hover. */}
                    <TableCellLayout truncate className={styles.mono} title={cell.partition}>
                      {shortPartition(cell.partition)}
                    </TableCellLayout>
                  </TableCell>
                  <TableCell>
                    <TableCellLayout
                      truncate
                      className={cell.lastUrl ? styles.truncate : styles.muted}
                    >
                      {cell.lastUrl ?? '—'}
                    </TableCellLayout>
                  </TableCell>
                  <TableCell>
                    <Badge
                      appearance="tint"
                      color={cell.persistent ? 'brand' : 'informative'}
                      size="small"
                    >
                      {cell.persistent ? 'Persistent' : 'Fresh'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className={styles.actions}>
                      <Button
                        size="small"
                        appearance="secondary"
                        aria-label="Restore parked cell"
                        icon={<ArrowSync16Regular />}
                        onClick={() => restoreMany([cell])}
                      >
                        Restore
                      </Button>
                      {/* N9 — Discard discards a preserved session: danger color +
                          a divider set it apart from the neutral Restore. */}
                      <Button
                        size="small"
                        appearance="subtle"
                        aria-label="Discard parked cell"
                        className={mergeClasses(styles.danger, styles.discardSep)}
                        icon={<Delete16Regular />}
                        onClick={() => scheduleDiscard([cell])}
                      >
                        Discard
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DrawerBody>
      </OverlayDrawer>
    </>
  )
}
