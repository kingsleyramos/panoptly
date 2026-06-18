import * as React from 'react'
import { useEffect, useState } from 'react'
import {
  makeStyles,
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
  Text,
} from '@fluentui/react-components'
import {
  Dismiss24Regular,
  ArrowSync16Regular,
  Delete16Regular,
  Archive20Regular,
} from '@fluentui/react-icons'
import { toast } from './toast/Toaster'
import type { ParkedCellInfo } from '../../shared/types'

interface Props {
  cells: ParkedCellInfo[]
  totalSlots: number
  occupiedSlots: Set<number>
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
  actions: { display: 'flex', gap: tokens.spacingHorizontalXS, justifyContent: 'flex-end' },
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
}: Props): JSX.Element | null {
  const styles = useStyles()
  const [open, setOpen] = useState(false)

  // Hide native cell views while the drawer is open so it isn't occluded.
  useEffect(() => {
    if (!open) return
    void window.panoptly.hideCells()
    return () => {
      void window.panoptly.showCells()
    }
  }, [open])

  // Nothing parked → close any open drawer and render nothing.
  useEffect(() => {
    if (cells.length === 0 && open) setOpen(false)
  }, [cells.length, open])

  if (cells.length === 0) return null

  const firstEmpty = (): number | null => {
    for (let i = 0; i < totalSlots; i++) {
      if (!occupiedSlots.has(i)) return i
    }
    return null
  }

  const remount = (cell: ParkedCellInfo): void => {
    const target = !occupiedSlots.has(cell.originalSlotIndex)
      ? cell.originalSlotIndex
      : firstEmpty()
    if (target === null) {
      toast.error('No empty slot available — grow the grid or close a cell first')
      return
    }
    window.panoptly.parked.remount(cell.partition, target)
  }

  const count = cells.length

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
          <Table size="small" aria-label="Parked cells">
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Slot</TableHeaderCell>
                <TableHeaderCell>Partition</TableHeaderCell>
                <TableHeaderCell>Last URL</TableHeaderCell>
                <TableHeaderCell>Session</TableHeaderCell>
                <TableHeaderCell />
              </TableRow>
            </TableHeader>
            <TableBody>
              {cells.map((cell) => (
                <TableRow key={cell.partition}>
                  <TableCell className={styles.mono}>{cell.originalSlotIndex}</TableCell>
                  <TableCell>
                    <TableCellLayout truncate className={styles.mono}>
                      {cell.partition}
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
                      {cell.persistent ? 'persist' : 'fresh'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className={styles.actions}>
                      <Button
                        size="small"
                        appearance="secondary"
                        icon={<ArrowSync16Regular />}
                        onClick={() => remount(cell)}
                      >
                        Remount
                      </Button>
                      <Button
                        size="small"
                        appearance="subtle"
                        aria-label="Destroy parked cell"
                        icon={<Delete16Regular />}
                        onClick={() => window.panoptly.parked.destroy(cell.partition)}
                      />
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
