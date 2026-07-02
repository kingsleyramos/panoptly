import * as React from 'react'
import { ChevronDownIcon, CheckIcon, DragHandleIcon } from '../../ui/icons'
import { Button, Dialog, DialogContent, cx } from '../../ui'
import '../appshell.css'

/** Table-column visibility + reorder modal (the view-bar "Columns ▾" button).
 *  Lists every reorderable/hideable column (the pinned `#` anchor is excluded by
 *  the caller); drag to reorder with a live drop-line, click to show/hide. */
export function ColumnsControl({
  columns,
  onToggle,
  onReorder,
  onReset,
  onOverlayOpenChange,
}: {
  columns: { id: string; label: string; visible: boolean }[]
  onToggle: (id: string) => void
  onReorder: (order: string[]) => void
  onReset: () => void
  onOverlayOpenChange: (open: boolean) => void
}): JSX.Element {
  const [open, setOpen] = React.useState(false)
  const [order, setOrder] = React.useState<string[]>([])
  // Live drag feedback: which row is being dragged, and which row it's hovering
  // over (so we can draw a drop-line showing where it would land).
  const [dragIdx, setDragIdx] = React.useState<number | null>(null)
  const [overIdx, setOverIdx] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (open) setOrder(columns.map((c) => c.id))
  }, [open, columns])

  const setOpenAndNotify = (o: boolean): void => {
    setOpen(o)
    onOverlayOpenChange(o)
  }

  const byOrder = order.length ? order.map((id) => columns.find((c) => c.id === id)).filter(Boolean) as typeof columns : columns

  const endDrag = (): void => {
    setDragIdx(null)
    setOverIdx(null)
  }
  const onDragStart = (e: React.DragEvent, i: number): void => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', String(i))
    setDragIdx(i)
  }
  const onDragOver = (e: React.DragEvent, i: number): void => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (i !== overIdx) setOverIdx(i)
  }
  const onDrop = (e: React.DragEvent, toIdx: number): void => {
    e.preventDefault()
    const fromIdx = Number(e.dataTransfer.getData('text/plain'))
    endDrag()
    if (fromIdx === toIdx || Number.isNaN(fromIdx)) return
    const next = [...order]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    setOrder(next)
    onReorder(next)
  }
  // Where the drop-line shows on the hovered row: above when dragging upward,
  // below when dragging downward (matches the splice insertion point).
  const dropEdge = (i: number): 'above' | 'below' | null => {
    if (dragIdx === null || overIdx !== i || dragIdx === i) return null
    return dragIdx < i ? 'below' : 'above'
  }
  // A11Y-06: Alt+Up/Down reorders a row without a mouse — the drag-and-drop
  // handles above had no keyboard equivalent.
  const moveRow = (i: number, dir: -1 | 1): void => {
    const to = i + dir
    if (to < 0 || to >= order.length) return
    const next = [...order]
    const [moved] = next.splice(i, 1)
    next.splice(to, 0, moved)
    setOrder(next)
    onReorder(next)
  }

  return (
    <>
      <Button
        variant="default"
        size="sm"
        className="bar-button--dim"
        iconRight={<ChevronDownIcon size={13} />}
        aria-label="Columns"
        onClick={() => setOpenAndNotify(true)}
      >
        Columns
      </Button>
      <Dialog open={open} onOpenChange={setOpenAndNotify}>
        <DialogContent
          title="Columns"
          width={360}
          footer={
            <>
              <Button variant="subtle" onClick={onReset}>Reset to defaults</Button>
              <Button variant="primary" onClick={() => setOpenAndNotify(false)}>Done</Button>
            </>
          }
        >
          <div className="columns">
            <div className="columns__hint">Drag <DragHandleIcon size={11} aria-hidden /> to reorder · click to show/hide</div>
            {byOrder.map((col, i) => {
              const edge = dropEdge(i)
              return (
              <div
                key={col.id}
                className={cx(
                  'columns__row',
                  dragIdx === i && 'columns__row--dragging',
                  edge === 'above' && 'columns__row--drop-above',
                  edge === 'below' && 'columns__row--drop-below',
                )}
                draggable
                onDragStart={(e) => onDragStart(e, i)}
                onDragOver={(e) => onDragOver(e, i)}
                onDragEnd={endDrag}
                onDrop={(e) => onDrop(e, i)}
                onClick={() => onToggle(col.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(col.id) }
                  else if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); moveRow(i, -1) }
                  else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); moveRow(i, 1) }
                }}
                aria-pressed={col.visible}
                title="Alt+Up or Alt+Down to reorder"
              >
                <span className="columns__drag-handle" aria-hidden><DragHandleIcon size={14} /></span>
                <span className={cx('columns__check', col.visible && 'columns__check--on')} aria-hidden>
                  {col.visible ? <CheckIcon size={13} /> : null}
                </span>
                <span className="columns__label">{col.label}</span>
              </div>
            )})}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
